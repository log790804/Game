// 平台爭霸的對戰規則。純 JavaScript、沒有畫面相依，可直接用 Node 測試。
// 單位：公尺、秒；角色座標為腳底中心，y 向上。

export const DT = 1 / 120
export const RULES = { stocks: 3, seconds: 99, frenzyAt: 20 }
export const BODY = { half: 0.42, height: 1.6 }
export const BLAST = { x: 16, top: 13.5, bottom: -9 }
export const MAIN = { half: 7.5, bottom: -2.4 }

const GRAVITY = 40
const RUN = 8.6
const JUMP_V = 15.2
const AIR_JUMP_V = 14
const MAX_FALL = 17
const FAST_FALL = 25
const BUFFER = 0.13
const COYOTE = 0.09
const PARRY_WINDOW = 0.14
const GUARD_MAX = 1

// 時間單位秒；kb = 基礎擊飛速度，grow = 每 1% 傷害增加的擊飛速度，angle = 擊飛角度
export const MOVES = {
  jab1: { start: 0.045, active: 0.07, end: 0.12, dmg: 3, kb: 3, grow: 0.008, angle: 20, reach: 0.95, r: 0.62, y: 0.85, lunge: 4, next: 'jab2' },
  jab2: { start: 0.045, active: 0.07, end: 0.13, dmg: 3, kb: 3.4, grow: 0.008, angle: 25, reach: 1.0, r: 0.62, y: 0.85, lunge: 4.5, next: 'jab3' },
  jab3: { start: 0.08, active: 0.09, end: 0.24, dmg: 7, kb: 9, grow: 0.085, angle: 48, reach: 1.1, r: 0.78, y: 0.95, lunge: 6.5 },
  spin: { start: 0.05, active: 0.2, end: 0.14, dmg: 8, kb: 8, grow: 0.09, angle: 45, reach: 0.35, r: 1.05, y: 0.8, lunge: 0 },
  spike: { start: 0.12, active: 9, end: 0.26, dmg: 11, kb: 10, grow: 0.08, angle: -72, reach: 0, r: 0.85, y: 0.15, lunge: 0 },
  smash: { start: 0.07, active: 0.12, end: 0.34, dmg: 10, kb: 11, grow: 0.1, angle: 34, reach: 1.2, r: 0.9, y: 0.85, lunge: 11 }
}

function mulberry(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const approach = (v, to, d) => (v < to ? Math.min(to, v + d) : Math.max(to, v - d))

function makeFighter(id, x) {
  return {
    id, x, y: 0, px: x, py: 0, vx: 0, vy: 0,
    facing: id === 0 ? 1 : -1,
    ground: null, jumps: 1, coyote: 0,
    state: 'free', t: 0, move: null, hit: false, comboNext: false, charge: 0, bombHit: false,
    jumpBuf: 0, attackBuf: 0, powerBuf: 0, downTap: 9, dropping: 0,
    airPower: true, guard: GUARD_MAX, guardAge: 9, parryLock: 0, slide: 0,
    damage: 0, stocks: RULES.stocks, invul: 0, respawn: 0, glove: 0, out: false,
    stun: 0, combo: 0, lastHitBy: -1,
    stats: { hits: 0, best: 0, parries: 0, dealt: 0, maxCombo: 0, bombs: 0, falls: 0, lost: 0 }
  }
}

export function createSim({ seed = 1 } = {}) {
  const rnd = mulberry(seed)
  const sim = {
    time: 0,
    left: RULES.seconds,
    freeze: 0,
    phase: 'ready', // ready → fight → over
    ready: 2.4,
    frenzy: false,
    sudden: false,
    winner: -1,
    fighters: [makeFighter(0, -3.4), makeFighter(1, 3.4)],
    platforms: [
      { x: 0, y: 0, half: MAIN.half, main: true, dy: 0, dx: 0 },
      { x: -5, y: 3, half: 1.75, base: [-5, 3], dy: 0, dx: 0 },
      { x: 5, y: 3, half: 1.75, base: [5, 3], dy: 0, dx: 0 },
      { x: 0, y: 5.6, half: 1.9, base: [0, 5.6], dy: 0, dx: 0 }
    ],
    bombs: [],
    pickups: [],
    itemIn: 7,
    events: [],
    nextId: 1
  }

  const emit = (type, data = {}) => sim.events.push({ type, ...data })

  function setState(f, state) {
    f.state = state
    f.t = 0
  }

  function startMove(f, name) {
    f.move = name
    f.hit = false
    f.bombHit = false
    f.comboNext = false
    setState(f, 'attack')
    emit('swing', { id: f.id, move: name, x: f.x, y: f.y, facing: f.facing })
  }

  function hitbox(f) {
    if (f.state !== 'attack' || !f.move) return null
    const m = MOVES[f.move]
    if (f.t < m.start || f.t >= m.start + m.active) return null
    const big = f.glove > 0 ? 0.35 : 0
    return { x: f.x + f.facing * (m.reach + big), y: f.y + m.y, r: m.r + big }
  }

  const overlapsBody = (h, f) => {
    const cx = clamp(h.x, f.x - BODY.half, f.x + BODY.half)
    const cy = clamp(h.y, f.y, f.y + BODY.height)
    return (cx - h.x) ** 2 + (cy - h.y) ** 2 < h.r * h.r
  }

  function hurt(target, attacker, { dmg, kb, grow, angle, dir, heavy, source, x, y }) {
    if (sim.frenzy) kb *= 1.25
    const speed = kb + (target.damage + dmg) * grow
    target.damage = Math.min(999, target.damage + dmg)
    let a = (angle * Math.PI) / 180
    // 下砸打到地上的人會把人彈起來
    if (angle < 0 && target.ground) a = (75 * Math.PI) / 180
    target.vx = Math.cos(a) * speed * dir
    target.vy = Math.sin(a) * speed
    if (target.vy > 0) target.ground = null
    const juggled = target.state === 'hitstun'
    target.stun = clamp(speed * 0.028, 0.2, 0.85)
    target.move = null
    target.charge = 0
    target.facing = -dir
    target.airPower = true
    target.launch = speed
    setState(target, 'hitstun')
    const k = clamp(speed / 26, 0, 1)
    sim.freeze = Math.max(sim.freeze, 0.035 + k * 0.16)
    if (attacker && attacker !== target) {
      target.lastHitBy = attacker.id
      attacker.combo = juggled ? attacker.combo + 1 : 1
      const s = attacker.stats
      s.hits += 1
      s.dealt += dmg
      s.best = Math.max(s.best, speed)
      s.maxCombo = Math.max(s.maxCombo, attacker.combo)
    }
    emit('hit', { id: target.id, by: attacker?.id ?? -1, x, y, dir, k, speed, heavy: !!heavy, source, angle: a, combo: attacker?.combo ?? 0 })
  }

  function stunFighter(f, seconds) {
    f.stun = seconds
    f.move = null
    f.charge = 0
    setState(f, 'dizzy')
  }

  const isParrying = (f) => f.state === 'guard' && f.t < PARRY_WINDOW && f.parryOk

  // 回傳 true 代表攻擊被防住
  function tryGuard(target, attacker, dmg, power, x, y) {
    if (target.state !== 'guard') return false
    if (isParrying(target)) {
      target.stats.parries += 1
      target.guard = GUARD_MAX
      sim.freeze = Math.max(sim.freeze, 0.2)
      emit('parry', { id: target.id, x, y })
      if (attacker) {
        stunFighter(attacker, 0.85)
        attacker.vx = -attacker.facing * 5
      }
      // 完美格擋後可立刻反擊
      setState(target, 'free')
      return true
    }
    target.guard -= dmg * 0.032 * power
    target.vx += (attacker ? attacker.facing : 0) * (3 + dmg * 0.25)
    sim.freeze = Math.max(sim.freeze, 0.05)
    if (target.guard <= 0) {
      target.guard = GUARD_MAX * 0.5
      stunFighter(target, 1.5)
      target.vy = 7
      target.ground = null
      emit('guardBreak', { id: target.id, x, y })
    } else {
      emit('guard', { id: target.id, x, y })
    }
    return true
  }

  function resolveHits() {
    const [a, b] = sim.fighters
    const ha = hitbox(a)
    const hb = hitbox(b)
    const canHit = (f, o, h) => h && !f.hit && !o.out && o.respawn <= 0 && o.invul <= 0 && overlapsBody(h, o)
    const boxesMeet = ha && hb && !a.hit && !b.hit && (ha.x - hb.x) ** 2 + (ha.y - hb.y) ** 2 < (ha.r + hb.r) ** 2 * 0.5
    const ca = canHit(a, b, ha)
    const cb = canHit(b, a, hb)
    if ((ca && cb) || (boxesMeet && (ca || cb))) {
      // 拚招：蓄力差距很大時強的一方壓過，否則雙方彈開
      const power = (f) => (f.move === 'smash' ? 1 + f.charge * 2 : f.move === 'jab3' || f.move === 'spike' ? 0.9 : 0.6)
      if (Math.abs(power(a) - power(b)) < 1) {
        a.hit = b.hit = true
        const dir = a.x <= b.x ? 1 : -1
        for (const [f, d] of [[a, -dir], [b, dir]]) {
          f.vx = d * 11
          f.vy = 5
          f.ground = null
          f.move = null
          f.stun = 0.2
          f.launch = 0
          setState(f, 'hitstun')
        }
        sim.freeze = Math.max(sim.freeze, 0.17)
        emit('clash', { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + 0.9 })
        return
      }
      if (power(a) > power(b)) strike(a, b, ha)
      else strike(b, a, hb)
      return
    }
    if (ca) strike(a, b, ha)
    if (cb) strike(b, a, hb)
  }

  function strike(f, o, h) {
    const m = MOVES[f.move]
    f.hit = true
    const c = f.move === 'smash' ? f.charge : 0
    const boost = f.glove > 0 ? 1.3 : 1
    const dmg = (m.dmg + c * 12) * boost
    const x = (h.x + o.x) / 2
    const y = clamp(h.y, o.y + 0.3, o.y + 1.4)
    if (tryGuard(o, f, dmg, f.move === 'smash' ? 1 + c * 0.8 : 1, x, y)) return
    const dir = f.move === 'spin' || f.move === 'spike' ? (o.x === f.x ? f.facing : Math.sign(o.x - f.x)) : f.facing
    hurt(o, f, {
      dmg, dir, x, y,
      kb: (m.kb + c * 7) * boost,
      grow: (m.grow + c * 0.075) * boost,
      angle: m.angle,
      heavy: f.move === 'smash' || f.move === 'jab3' || f.move === 'spike',
      source: f.move
    })
    if (f.move === 'spike') {
      f.vy = 11
      f.jumps = 1
      f.move = null
      setState(f, 'free')
    }
  }

  function doJump(f) {
    if (f.ground || f.coyote > 0) {
      f.vy = JUMP_V
      f.ground = null
      f.coyote = 0
      f.jumpBuf = 0
      f.cut = true
      emit('jump', { id: f.id, x: f.x, y: f.y })
      return true
    }
    if (f.jumps > 0) {
      f.vy = AIR_JUMP_V
      f.jumps -= 1
      f.jumpBuf = 0
      f.cut = true
      emit('jump', { id: f.id, x: f.x, y: f.y, air: true })
      return true
    }
    return false
  }

  function control(f, inp) {
    f.jumpBuf = inp.jumpPress ? BUFFER : f.jumpBuf - DT
    f.attackBuf = inp.attackPress ? BUFFER : f.attackBuf - DT
    f.powerBuf = inp.powerPress ? BUFFER : f.powerBuf - DT
    f.downTap += DT
    f.t += DT
    f.guardAge += DT
    f.parryLock -= DT
    f.invul -= DT
    f.dropping -= DT
    if (f.glove > 0) {
      f.glove -= DT
      if (f.glove <= 0) emit('gloveEnd', { id: f.id })
    }
    f.coyote = f.ground ? COYOTE : f.coyote - DT
    if (f.state !== 'guard') f.guard = Math.min(GUARD_MAX, f.guard + DT * 0.22)

    let accel = f.ground ? 95 : 48
    let want = inp.x * RUN
    let turn = false

    if (f.state === 'hitstun') {
      f.vx += inp.x * 9 * DT
      f.vx *= Math.exp(-0.9 * DT)
      if (f.t >= f.stun) {
        f.launch = 0
        setState(f, 'free')
      }
      return
    }
    if (f.state === 'dizzy') {
      f.vx = approach(f.vx, 0, (f.ground ? 30 : 6) * DT)
      if (f.t >= f.stun) setState(f, 'free')
      return
    }

    if (f.state === 'free') {
      turn = true
      // 平台下跳：快速點兩下「下」
      if (inp.downPress) {
        if (f.downTap < 0.28 && f.ground && !f.ground.main) {
          f.dropping = 0.22
          f.ground = null
          f.coyote = 0
          f.y -= 0.05
        }
        f.downTap = 0
      }
      if (f.attackBuf > 0) {
        f.attackBuf = 0
        if (inp.x) f.facing = Math.sign(inp.x)
        if (f.ground) startMove(f, 'jab1')
        else if (inp.down) {
          startMove(f, 'spike')
          f.vy = 5
        } else startMove(f, 'spin')
      } else if (f.powerBuf > 0 && (f.ground || f.airPower)) {
        f.powerBuf = 0
        if (inp.x) f.facing = Math.sign(inp.x)
        f.charge = 0
        f.chargeLv = 0
        setState(f, 'charge')
      } else if (inp.down && f.ground && f.dropping <= 0) {
        f.parryOk = f.parryLock <= 0
        f.parryLock = 0.45
        setState(f, 'guard')
        emit('guardUp', { id: f.id })
      } else if (f.jumpBuf > 0) doJump(f)
    } else if (f.state === 'charge') {
      if (inp.x && f.ground) f.facing = Math.sign(inp.x)
      const rate = f.ground ? 1.15 : 2.4
      f.charge = Math.min(1, f.charge + DT * rate)
      const lv = Math.floor(f.charge * 3.001)
      if (lv > f.chargeLv) {
        f.chargeLv = lv
        emit('charge', { id: f.id, lv })
      }
      want = f.ground ? inp.x * 2.2 : inp.x * 3
      if (!f.ground) f.vy = Math.max(f.vy, -3)
      if ((!inp.power && f.t > 0.08) || f.t > (f.ground ? 2 : 0.45)) {
        startMove(f, 'smash')
        if (!f.ground) {
          f.airPower = false
          f.vy = 12.5
        }
      }
    } else if (f.state === 'attack') {
      const m = MOVES[f.move]
      want = 0
      accel = f.ground ? 40 : 0
      if (f.move === 'spin') {
        accel = 40
        want = inp.x * RUN * 0.9
      }
      const active = f.t >= m.start && f.t < m.start + m.active
      if (f.t - DT < m.start && f.t >= m.start) {
        f.vx = f.facing * Math.max(m.lunge * (f.move === 'smash' ? 0.75 + f.charge * 0.6 : 1), Math.abs(f.vx) * (m.lunge ? 0.5 : 1)) * (m.lunge ? 1 : Math.sign(f.vx * f.facing || 1))
        if (f.move === 'spike') f.vx *= 0.4
      }
      if (f.move === 'spike') {
        accel = 6
        want = inp.x * 4
        if (active) f.vy = -23
        if (f.ground) {
          emit('slam', { id: f.id, x: f.x, y: f.y })
          f.t = m.start + m.active
          f.move = 'spikeEnd'
          f.hit = true
          setState(f, 'land')
          f.vx = 0
        }
      } else {
        if (m.next && f.attackBuf > 0 && f.t > m.start) {
          f.comboNext = true
          f.attackBuf = 0
        }
        if (f.comboNext && f.t >= m.start + m.active + 0.02 && f.ground) {
          if (inp.x) f.facing = Math.sign(inp.x)
          startMove(f, m.next)
        } else if (f.t >= m.start + m.active + m.end) {
          f.move = null
          setState(f, 'free')
        }
      }
    } else if (f.state === 'land') {
      want = 0
      if (f.t >= MOVES.spike.end) {
        f.move = null
        setState(f, 'free')
      }
    } else if (f.state === 'guard') {
      want = 0
      accel = 45
      f.guard -= DT * 0.16
      if (inp.x) f.facing = Math.sign(inp.x)
      if (f.guard <= 0) {
        f.guard = GUARD_MAX * 0.5
        stunFighter(f, 1.2)
        emit('guardBreak', { id: f.id, x: f.x, y: f.y + 0.8 })
      } else if (f.jumpBuf > 0) {
        setState(f, 'free')
        doJump(f)
      } else if (inp.downPress && f.ground && !f.ground.main && f.downTap < 0.28) {
        f.dropping = 0.22
        f.ground = null
        f.y -= 0.05
        setState(f, 'free')
      } else if ((!inp.down && f.t > 0.12) || !f.ground) setState(f, 'free')
      if (inp.downPress) f.downTap = 0
    }

    if (turn && inp.x && f.state === 'free') f.facing = Math.sign(inp.x)
    f.vx = approach(f.vx, want, accel * DT)
    // 放開跳躍鍵就提早下落，輕點是小跳
    if (f.cut && !inp.jump && f.vy > 6 && f.state !== 'attack') f.vy = 6
    if (f.vy <= 0 || !inp.jump) f.cut = false
    f.fast = inp.down && !f.ground && f.vy < 3 && f.state === 'free'
  }

  function moveFighter(f, inp) {
    if (f.ground) {
      f.x += f.ground.dx
      f.y += f.ground.dy
    } else {
      const floaty = f.state === 'hitstun' ? 0.62 : 1
      f.vy -= GRAVITY * floaty * (f.fast ? 1.9 : 1) * DT
      const cap = f.fast ? FAST_FALL : MAX_FALL
      if (f.vy < -cap && f.state !== 'hitstun' && f.move !== 'spike') f.vy = -cap
    }
    const oldY = f.y
    f.x += f.vx * DT
    if (!f.ground) f.y += f.vy * DT

    if (f.ground) {
      if (Math.abs(f.x - f.ground.x) > f.ground.half + BODY.half * 0.6) f.ground = null
      else f.vy = 0
    }
    if (!f.ground && f.vy <= 0) {
      for (const p of sim.platforms) {
        if (f.dropping > 0 && !p.main) continue
        if (Math.abs(f.x - p.x) < p.half + BODY.half * 0.6 && oldY >= p.y - Math.max(0, p.dy) - 0.06 && f.y <= p.y) {
          // 高速被打落地會反彈
          if (f.state === 'hitstun' && f.vy < -13) {
            f.y = p.y
            f.vy = -f.vy * 0.55
            emit('bounce', { id: f.id, x: f.x, y: f.y })
            break
          }
          const v = f.vy
          f.y = p.y
          f.vy = 0
          f.ground = p
          f.jumps = 1
          f.airPower = true
          f.launch = 0
          if (v < -5) emit('land', { id: f.id, x: f.x, y: f.y, v: -v })
          if (f.state === 'attack' && f.move === 'spin') {
            f.move = null
            setState(f, 'free')
          }
          break
        }
      }
    }
    // 主島是實心的
    if (!f.ground && f.y < -0.02 && f.y + BODY.height > MAIN.bottom) {
      const edge = MAIN.half + BODY.half
      if (Math.abs(f.x) < edge) {
        const side = Math.sign(f.x) || 1
        if (Math.abs(f.x) > MAIN.half - 1.2) {
          f.x = side * edge
          if (f.vx * side < 0) f.vx = 0
        } else if (f.vy > 0) f.vy = 0
      }
      // 靠近崖邊並往內推就會自動翻上去
      if (Math.abs(f.x) < edge + 0.35 && f.y > -1.5 && f.vy < 5 && inp.x * f.x < 0 && f.state === 'free') {
        f.vy = 12.5
        f.jumps = Math.max(f.jumps, 1)
        f.cut = false
        emit('ledge', { id: f.id, x: f.x, y: 0 })
      }
    }
  }

  function knockOut(f) {
    const o = sim.fighters[1 - f.id]
    emit('ko', {
      id: f.id,
      by: f.lastHitBy,
      x: clamp(f.x, -BLAST.x, BLAST.x),
      y: clamp(f.y, BLAST.bottom, BLAST.top),
      last: f.stocks <= 1
    })
    if (f.lastHitBy < 0) f.stats.falls += 1
    f.stocks -= 1
    f.stats.lost += 1
    o.combo = 0
    const fresh = makeFighter(f.id, f.id === 0 ? -2.2 : 2.2)
    Object.assign(f, fresh, { stocks: f.stocks, stats: f.stats, y: 7.2, py: 7.2, respawn: 1.1 })
    if (f.stocks <= 0) {
      f.out = true
      finish(o.stocks > 0 ? o.id : -1)
    }
  }

  function finish(winner) {
    if (sim.phase === 'over') {
      return
    }
    sim.phase = 'over'
    sim.winner = winner
    emit('over', { winner })
  }

  function explode(b) {
    b.dead = true
    emit('boom', { x: b.x, y: b.y })
    for (const f of sim.fighters) {
      if (f.out || f.respawn > 0 || f.invul > 0) continue
      const dx = f.x - b.x
      const dy = f.y + 0.8 - b.y
      if (Math.hypot(dx, dy) > 3) continue
      const owner = sim.fighters[b.owner] ?? null
      if (tryGuard(f, null, 15, 1.2, f.x, f.y + 0.8)) continue
      if (owner && owner !== f) owner.stats.bombs += 1
      hurt(f, owner, {
        dmg: 15, kb: 12, grow: 0.1, angle: 52, dir: Math.sign(dx) || -f.facing,
        heavy: true, source: 'bomb', x: f.x, y: f.y + 0.8
      })
    }
    sim.freeze = Math.max(sim.freeze, 0.12)
  }

  function updateItems() {
    if (sim.phase === 'fight') {
      sim.itemIn -= DT
      if (sim.itemIn <= 0) {
        sim.itemIn = sim.sudden ? 2.4 : sim.frenzy ? 4.5 : 9 + rnd() * 3
        const x = (rnd() * 2 - 1) * 6
        if (sim.sudden || sim.bombs.length === 0 && rnd() < 0.62) {
          sim.bombs.push({ id: sim.nextId++, x, y: 12, px: x, py: 12, vx: 0, vy: 0, r: 0.5, owner: -1, fuse: sim.sudden ? 3 : 9, hot: 0 })
          emit('item', { kind: 'bomb', x })
        } else if (sim.pickups.length === 0) {
          sim.pickups.push({ id: sim.nextId++, x, y: 12, px: x, py: 12, vy: 0, life: 10 })
          emit('item', { kind: 'glove', x })
        }
      }
    }

    for (const p of sim.pickups) {
      const old = p.y
      p.vy = Math.max(-5, p.vy - 14 * DT)
      p.y += p.vy * DT
      for (const pl of sim.platforms) {
        if (Math.abs(p.x - pl.x) < pl.half && old - 0.55 >= pl.y - 0.06 && p.y - 0.55 <= pl.y) {
          p.y = pl.y + 0.55
          p.vy = 0
        }
      }
      p.life -= DT
      for (const f of sim.fighters) {
        if (p.life > 0 && !f.out && f.respawn <= 0 && Math.abs(f.x - p.x) < 0.95 && Math.abs(f.y + 0.7 - p.y) < 1.2) {
          p.life = 0
          f.glove = 8
          emit('glove', { id: f.id, x: p.x, y: p.y })
        }
      }
    }
    sim.pickups = sim.pickups.filter((p) => p.life > 0 && p.y > -10)

    for (const b of sim.bombs) {
      const old = b.y
      b.hot -= DT
      b.vy -= (b.hot > 0 ? 9 : 26) * DT
      b.x += b.vx * DT
      b.y += b.vy * DT
      for (const p of sim.platforms) {
        if (Math.abs(b.x - p.x) < p.half + 0.2 && b.vy < 0 && old - b.r >= p.y - Math.max(0, p.dy) - 0.06 && b.y - b.r <= p.y) {
          b.y = p.y + b.r
          b.vy = b.vy < -4 ? -b.vy * 0.5 : 0
          b.vx *= 0.86
        }
      }
      if (b.vy === 0) b.vx = approach(b.vx, 0, 5 * DT)
      b.fuse -= DT
      for (const f of sim.fighters) {
        const h = hitbox(f)
        if (h && !f.bombHit && (h.x - b.x) ** 2 + (h.y - b.y) ** 2 < (h.r + b.r + 0.15) ** 2) {
          // 打回去！每次來回都更快
          f.bombHit = true
          const pw = f.move === 'smash' ? 1.25 + f.charge * 0.5 : 1
          b.rally = b.owner >= 0 && b.owner !== f.id ? (b.rally ?? 0) + 1 : 0
          const sp = Math.min(30, (15 + b.rally * 2.5) * pw)
          b.owner = f.id
          b.vx = f.facing * sp
          b.vy = f.move === 'spike' ? -8 : 3.5
          b.hot = 0.9
          b.fuse = Math.max(b.fuse, 2.5)
          sim.freeze = Math.max(sim.freeze, 0.07)
          emit('bombHit', { id: f.id, x: b.x, y: b.y, rally: b.rally })
        } else if (b.owner >= 0 && b.owner !== f.id && b.hot > 0 && !f.out && f.respawn <= 0 && f.invul <= 0 && overlapsBody({ x: b.x, y: b.y, r: b.r + 0.1 }, f)) {
          if (isParrying(f)) {
            tryGuard(f, null, 0, 0, b.x, b.y)
            b.vx = -b.vx * 1.3
            b.vy = 3
            b.owner = f.id
            b.hot = 0.9
          } else b.fuse = 0
        }
      }
      if (b.fuse <= 0) explode(b)
    }
    sim.bombs = sim.bombs.filter((b) => !b.dead && b.y > -12 && Math.abs(b.x) < 24)
  }

  function movePlatforms() {
    for (const p of sim.platforms) {
      if (!p.base) continue
      const ox = p.x
      const oy = p.y
      const t = sim.time
      if (p.base[0] === 0) p.x = Math.sin(t * 0.55) * 2.6
      else p.y = p.base[1] + Math.sin(t * 0.7 + (p.base[0] > 0 ? Math.PI : 0)) * 0.7
      p.dx = p.x - ox
      p.dy = p.y - oy
    }
  }

  const IDLE = { x: 0, down: false, jump: false, power: false }

  sim.step = (inputs) => {
    for (const o of [...sim.fighters, ...sim.bombs, ...sim.pickups]) {
      o.px = o.x
      o.py = o.y
    }
    // 頓幀期間仍記住按鍵，才不會吃掉輸入
    if (sim.freeze > 0) {
      sim.freeze -= DT
      sim.fighters.forEach((f, i) => {
        const inp = inputs[i]
        if (inp.jumpPress) f.jumpBuf = BUFFER
        if (inp.attackPress) f.attackBuf = BUFFER
        if (inp.powerPress) f.powerBuf = BUFFER
      })
      return
    }
    sim.time += DT
    if (sim.phase === 'ready') {
      const before = Math.ceil(sim.ready / 0.8)
      sim.ready -= DT
      const now = Math.ceil(sim.ready / 0.8)
      if (sim.ready <= 0) {
        sim.phase = 'fight'
        emit('go')
      } else if (now !== before) emit('count', { n: now })
    }
    movePlatforms()
    const locked = sim.phase !== 'fight'

    for (const f of sim.fighters) {
      if (f.out) continue
      const inp = locked ? IDLE : inputs[f.id]
      if (f.respawn > 0) {
        f.respawn -= DT
        if (f.respawn <= 0) {
          f.invul = 1.6
          emit('respawn', { id: f.id, x: f.x, y: f.y })
        }
        continue
      }
      control(f, inp)
      moveFighter(f, inp)
    }

    const [a, b] = sim.fighters
    // 站在一起時輕輕推開，避免重疊
    if (a.ground && b.ground && Math.abs(a.y - b.y) < 0.8 && Math.abs(a.x - b.x) < 0.8 && !a.out && !b.out) {
      const push = (a.x <= b.x ? 1 : -1) * 3 * DT
      a.x -= push
      b.x += push
    }

    if (sim.phase === 'fight') resolveHits()
    updateItems()

    for (const f of sim.fighters) {
      if (f.out || f.respawn > 0) continue
      if (Math.abs(f.x) > BLAST.x || f.y < BLAST.bottom || (f.y > BLAST.top && f.state === 'hitstun')) {
        if (sim.phase === 'fight') knockOut(f)
        else f.out = true
      }
    }

    if (sim.phase === 'fight' && !sim.sudden) {
      sim.left = Math.max(0, sim.left - DT)
      if (!sim.frenzy && sim.left <= RULES.frenzyAt) {
        sim.frenzy = true
        sim.itemIn = Math.min(sim.itemIn, 1)
        emit('frenzy')
      }
      if (sim.left <= 0) {
        if (a.stocks !== b.stocks) finish(a.stocks > b.stocks ? 0 : 1)
        else {
          sim.sudden = true
          sim.frenzy = true
          sim.itemIn = 3
          for (const f of sim.fighters) {
            f.stocks = 1
            f.damage = Math.max(f.damage, 100)
          }
          emit('sudden')
        }
      }
    }
  }

  return sim
}

export function kosOf(sim, id) {
  return sim.fighters[1 - id].stats.lost
}
