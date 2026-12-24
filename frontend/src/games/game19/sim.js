// 平台爭霸的對戰規則。純 JavaScript、沒有畫面相依，可直接用 Node 測試。
// 單位：公尺、秒；角色座標為腳底中心，y 向上。

export const DT = 1 / 120
export const RULES = { stocks: 3, seconds: 99, frenzyAt: 20 }
export const BODY = { half: 0.42, height: 1.75 }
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
const FOOTING = 0.12 // 腳可以超出平台邊緣的距離，和畫面上的草皮邊緣一致
export const HANG_Y = -1.42 // 抓住島邊時腳底的高度
export const GAUGE_MAX = 100
export const SUPER = {
  // 玩家 1：突進抓住對手後連打
  rush: { start: 0.12, dash: 0.42, end: 0.5, speed: 19, hits: 10, gap: 0.07, dmg: 1.6 },
  // 玩家 2：原地發射光束
  beam: { start: 0.34, active: 0.85, end: 0.42, length: 11, half: 0.72, gap: 0.08, dmg: 1.6 },
  finish: { dmg: 12, kb: 15, grow: 0.11, angle: 40 }
}

// 快速點兩下方向：地上衝刺，空中閃避（每次離地一次，途中打不到）
export const DASH = { time: 0.17, speed: 17, airTime: 0.2, airSpeed: 13, safe: 0.16, tap: 0.22, cd: 0.3 }
// 近身同時按攻擊和重斬：抓起對手，依按住的方向丟出去。防禦擋不住，但對手可以搶按攻擊掙脫
export const THROW = {
  reach: 1.55, hold: 0.3, escape: 0.14,
  forward: { dmg: 8, kb: 11, grow: 0.075, angle: 40 },
  back: { dmg: 8, kb: 11.5, grow: 0.08, angle: 38 },
  up: { dmg: 7, kb: 13, grow: 0.045, angle: 86 },
  down: { dmg: 6, kb: 9.5, grow: 0.012, angle: 80 }
}

// 三種戰場，只差在浮空平台的位置與移動方式。base 是中心，sway 是移動幅度，rate 是快慢
export const ARENAS = [
  { name: '月光遺跡', plats: [
    { base: [-5, 3], half: 1.75, sway: [0, 0.7], rate: 0.7, phase: 0 },
    { base: [5, 3], half: 1.75, sway: [0, 0.7], rate: 0.7, phase: Math.PI },
    { base: [0, 5.6], half: 1.9, sway: [2.6, 0], rate: 0.55, phase: 0 }] },
  // 兩側平台盪到島外，掉下去時可以接住人
  { name: '霞光鐘擺', plats: [
    { base: [-7.6, 2.5], half: 1.75, sway: [2.4, 0], rate: 0.6, phase: 0 },
    { base: [7.6, 2.5], half: 1.75, sway: [2.4, 0], rate: 0.6, phase: Math.PI },
    { base: [0, 3.4], half: 1.9, sway: [0, 0.5], rate: 0.8, phase: 0 }] },
  // 高低交錯的升降梯
  { name: '極光高塔', plats: [
    { base: [-3.4, 3.9], half: 1.75, sway: [0, 1.5], rate: 0.5, phase: 0 },
    { base: [3.4, 3.9], half: 1.75, sway: [0, 1.5], rate: 0.5, phase: Math.PI },
    { base: [0, 7.1], half: 1.9, sway: [0.8, 0], rate: 0.6, phase: 0 }] }
]
const platAt = (d, t) => [d.base[0] + Math.sin(t * d.rate + d.phase) * d.sway[0], d.base[1] + Math.sin(t * d.rate + d.phase) * d.sway[1]]

// 時間單位秒；kb = 基礎擊飛速度，grow = 每 1% 傷害增加的擊飛速度，angle = 擊飛角度
export const MOVES = {
  jab1: { start: 0.045, active: 0.07, end: 0.12, dmg: 3, kb: 3, grow: 0.008, angle: 20, reach: 0.95, r: 0.5, y: 0.85, lunge: 4, next: 'jab2' },
  jab2: { start: 0.045, active: 0.07, end: 0.13, dmg: 3, kb: 3.4, grow: 0.008, angle: 25, reach: 1.0, r: 0.5, y: 0.85, lunge: 4.5, next: 'jab3' },
  jab3: { start: 0.08, active: 0.09, end: 0.24, dmg: 7, kb: 9, grow: 0.085, angle: 48, reach: 1.1, r: 0.6, y: 0.95, lunge: 6.5 },
  spin: { start: 0.05, active: 0.2, end: 0.14, dmg: 8, kb: 8, grow: 0.09, angle: 45, reach: 0, r: 1.2, y: 0.85, lunge: 0 },
  spike: { start: 0.12, active: 9, end: 0.26, dmg: 11, kb: 10, grow: 0.08, angle: -72, reach: 0, r: 0.85, y: 0.15, lunge: 0 },
  upper: { start: 0.07, active: 0.13, end: 0.27, dmg: 7, kb: 12.5, grow: 0.045, angle: 84, reach: 0.6, r: 0.6, y: 1.25, lunge: 3 },
  wave: { start: 0.17, active: 0, end: 0.26, dmg: 5, kb: 6, grow: 0.03, angle: 62, reach: 0, r: 0, y: 0, lunge: 0 },
  smash: { start: 0.07, active: 0.12, end: 0.34, dmg: 10, kb: 11, grow: 0.1, angle: 34, reach: 1.2, r: 0.72, y: 0.85, lunge: 11 },
  dashHit: { start: 0.055, active: 0.12, end: 0.24, dmg: 7, kb: 9.5, grow: 0.06, angle: 58, reach: 1.1, r: 0.62, y: 0.8, lunge: 14 },
  grab: { start: 0.06, active: 0.07, end: 0.27, lunge: 5, box: false }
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
    stun: 0, combo: 0, lastHitBy: -1, hurtBy: '', safe: 0,
    tapDir: 0, tapAge: 9, lastX: 0, dashCd: 0, airDash: true, dir: 0,
    gauge: 0, attackAge: 9, powerAge: 9, waveCd: 0, hangs: 2, hangLock: 0, side: 0, grip: 0,
    stats: { hits: 0, best: 0, parries: 0, dealt: 0, maxCombo: 0, bombs: 0, falls: 0, lost: 0, supers: 0 }
  }
}

export function createSim({ seed = 1, arena = seed % ARENAS.length } = {}) {
  const rnd = mulberry(seed)
  const layout = ARENAS[arena].plats
  const sim = {
    arena,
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
      ...layout.map((d) => { const [x, y] = platAt(d, 0); return { x, y, half: d.half, def: d, dy: 0, dx: 0 } })
    ],
    bombs: [],
    pickups: [],
    waves: [],
    cine: 0,
    cineId: -1,
    itemIn: 7,
    events: [],
    nextId: 1
  }

  const emit = (type, data = {}) => sim.events.push({ type, ...data })

  function setState(f, state) {
    f.state = state
    f.t = 0
  }

  const targetable = (o) => !o.out && o.respawn <= 0 && o.invul <= 0 && o.safe <= 0 && o.state !== 'perch'

  // 造成與承受傷害都會累積必殺技能量
  function charge(f, amount) {
    if (sim.phase !== 'fight' || f.gauge >= GAUGE_MAX) return
    f.gauge = Math.min(GAUGE_MAX, f.gauge + amount)
    if (f.gauge >= GAUGE_MAX) emit('gaugeFull', { id: f.id })
  }

  function startSuper(f) {
    f.gauge = 0
    f.attackBuf = f.powerBuf = 0
    f.attackAge = f.powerAge = 9
    f.move = null
    f.charge = 0
    f.ticks = 0
    f.grip = 0
    f.stats.supers += 1
    f.vx = f.vy = 0
    setState(f, 'super')
    sim.cine = 0.75
    sim.cineId = f.id
    emit('super', { id: f.id, x: f.x, y: f.y })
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
    if (m.box === false || f.t < m.start || f.t >= m.start + m.active) return null
    const big = f.glove > 0 ? 0.35 : 0
    // 膠囊形判定：從身體延伸到拳頭，貼身與拳尖都打得到
    const reach = m.reach + big
    const r = m.r + big
    const a = f.x + f.facing * Math.min(reach, r)
    const b = f.x + f.facing * reach
    return { x: b, lo: Math.min(a, b), hi: Math.max(a, b), y: f.y + m.y, r }
  }

  const overlapsBody = (h, f) => {
    const lo = h.lo ?? h.x
    const hi = h.hi ?? h.x
    const dx = Math.max(0, lo - (f.x + BODY.half), f.x - BODY.half - hi)
    const dy = clamp(h.y, f.y, f.y + BODY.height) - h.y
    return dx * dx + dy * dy < h.r * h.r
  }

  function hurt(target, attacker, { dmg, kb, grow, angle, dir, heavy, source, x, y }) {
    if (source !== 'super') {
      if (attacker && attacker !== target) charge(attacker, dmg * 0.62)
      charge(target, dmg * 0.5)
    }
    // 必殺技發動中只會受傷，不會被打斷
    if (target.state === 'super' || target.state === 'superHit') {
      target.damage = Math.min(999, target.damage + dmg * 0.6)
      sim.freeze = Math.max(sim.freeze, 0.05)
      emit('armor', { id: target.id, x, y })
      return
    }
    if (sim.frenzy) kb *= 1.25
    const speed = kb + (target.damage + dmg) * grow
    target.damage = Math.min(999, target.damage + dmg)
    let a = (angle * Math.PI) / 180
    // 下砸打到地上的人會把人彈起來
    if (angle < 0 && target.ground) a = (75 * Math.PI) / 180
    target.vx = Math.cos(a) * speed * dir
    target.vy = Math.sin(a) * speed
    if (target.vy > 0) target.ground = null
    const juggled = target.state === 'hitstun' || target.state === 'caught'
    target.stun = clamp(speed * 0.028, 0.2, 0.85)
    target.move = null
    target.charge = 0
    target.facing = -dir
    target.airPower = target.airDash = true
    target.launch = speed
    target.hurtBy = source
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
    if (sim.phase === 'fight' && isFatal(target)) {
      sim.freeze = Math.max(sim.freeze, 0.26)
      emit('fatal', { id: target.id, by: attacker?.id ?? -1, x: target.x, y: target.y + 0.9, last: target.stocks <= 1 })
    }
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
      charge(target, 14)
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

  // 雙方彈開，誰都不受傷
  function bounceApart(type) {
    const [a, b] = sim.fighters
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
    emit(type, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + 0.9 })
  }

  const GRABBABLE = ['free', 'guard', 'charge', 'dizzy', 'land', 'attack']
  const reaching = (f) => f.state === 'attack' && f.move === 'grab' && !f.hit && f.t >= MOVES.grab.start && f.t < MOVES.grab.start + MOVES.grab.active
  function resolveGrabs() {
    for (const f of sim.fighters) {
      const o = sim.fighters[1 - f.id]
      const dx = (o.x - f.x) * f.facing
      if (!reaching(f) || !targetable(o) || !GRABBABLE.includes(o.state) || dx < -0.3 || dx > THROW.reach || Math.abs(o.y - f.y) > 0.9) continue
      f.hit = true
      if (o.move === 'grab' && o.state === 'attack') { bounceApart('throwBreak'); return }
      o.helpless = o.state === 'dizzy'
      hold(f, o)
      f.vx = 0
      f.dir = 0
      setState(f, 'throw')
      sim.freeze = Math.max(sim.freeze, 0.06)
      emit('grabbed', { id: o.id, by: f.id, x: o.x, y: o.y + 1 })
      return
    }
  }

  // 被打飛後不碰到任何平台、直接飛出場外，就是致命一擊
  function isFatal(f) {
    let { x, y, vx, vy } = f
    for (let t = 0; t < f.stun; t += DT) {
      const old = y
      // 就算全力往回推也救不回來才算
      vx = approach(vx, 0, 9 * DT) * Math.exp(-0.9 * DT)
      vy -= GRAVITY * 0.62 * DT
      x += vx * DT
      y += vy * DT
      if (Math.abs(x) > BLAST.x || y > BLAST.top || y < BLAST.bottom) return true
      if (vy < 0 && sim.platforms.some((p) => Math.abs(x - p.x) < p.half + 0.3 && old >= p.y - 0.1 && y <= p.y + 0.1)) return false
      if (Math.abs(x) < MAIN.half && y < 0 && y > MAIN.bottom) return false
    }
    return false
  }

  function resolveHits() {
    const [a, b] = sim.fighters
    const ha = hitbox(a)
    const hb = hitbox(b)
    const canHit = (f, o, h) => h && !f.hit && targetable(o) && overlapsBody(h, o)
    const boxesMeet = ha && hb && !a.hit && !b.hit && (ha.x - hb.x) ** 2 + (ha.y - hb.y) ** 2 < (ha.r + hb.r) ** 2 * 0.5
    const ca = canHit(a, b, ha)
    const cb = canHit(b, a, hb)
    if ((ca && cb) || (boxesMeet && (ca || cb))) {
      // 拚招：蓄力差距很大時強的一方壓過，否則雙方彈開
      const power = (f) => (f.move === 'smash' ? 1 + f.charge * 2 : f.move === 'dashHit' || f.move === 'jab3' || f.move === 'spike' ? 0.9 : 0.6)
      if (Math.abs(power(a) - power(b)) < 1) {
        a.hit = b.hit = true
        bounceApart('clash')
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
      heavy: f.move === 'smash' || f.move === 'dashHit' || f.move === 'jab3' || f.move === 'spike',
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

  const leave = (f, lock = 0) => {
    setState(f, 'free')
    f.hangLock = lock
  }

  // 抓邊、重生平台、倒地與必殺技：這些狀態完全接管角色
  function specialState(f, inp) {
    const o = sim.fighters[1 - f.id]
    if (f.state === 'perch') {
      f.vx = f.vy = 0
      f.y = 6.9 + Math.max(0, 0.5 - f.t) * 9
      f.invul = 1.3
      const act = inp.x || inp.down || f.jumpBuf > 0 || f.attackBuf > 0 || f.powerBuf > 0
      if ((f.t > 0.5 && act) || f.t > 3) {
        leave(f)
        emit('perchEnd', { id: f.id, x: f.x, y: f.y })
      }
      return true
    }
    if (f.state === 'hang') {
      f.vx = f.vy = 0
      f.x = approach(f.x, f.side * (MAIN.half + 0.36), 16 * DT)
      f.y = approach(f.y, HANG_Y, 18 * DT)
      f.facing = -f.side
      if (f.t < 0.16) return true
      if (f.jumpBuf > 0) {
        leave(f, 0.3)
        f.coyote = 0.05
        doJump(f)
      } else if (f.attackBuf > 0 || inp.x * f.side < 0) {
        f.climbHit = f.attackBuf > 0
        f.attackBuf = 0
        setState(f, 'climb')
        f.safe = 0.25
      } else if (inp.downPress || inp.x * f.side > 0 || f.t > 2.2) {
        leave(f, 0.45)
        f.vx = f.side * 2.5
      }
      return true
    }
    if (f.state === 'climb') {
      const u = Math.min(1, f.t / 0.24)
      f.vx = f.vy = 0
      f.y = HANG_Y * (1 - Math.min(1, u * 1.5))
      f.x = f.side * (MAIN.half + 0.36 - Math.max(0, u - 0.45) * 1.7)
      if (u >= 1) {
        f.y = 0
        f.ground = sim.platforms[0]
        f.jumps = 1
        f.hangs = 2
        f.airPower = f.airDash = true
        leave(f)
        emit('land', { id: f.id, x: f.x, y: 0, v: 6 })
        if (f.climbHit) startMove(f, 'jab3')
      }
      return true
    }
    if (f.state === 'down') {
      f.vx = approach(f.vx, 0, 26 * DT)
      if (f.t >= 0.3) {
        f.roll = Math.sign(inp.x)
        f.safe = 0.34
        setState(f, 'getup')
        emit('getup', { id: f.id, x: f.x, y: f.y })
      }
      return true
    }
    if (f.state === 'getup') {
      f.vx = f.roll * 9 * (1 - f.t / 0.26)
      if (f.t >= 0.26 || !f.ground) leave(f)
      return true
    }
    if (f.state === 'caught') {
      f.vx = approach(f.vx, 0, 20 * DT)
      f.vy = 0
      f.stun -= DT
      if (f.stun <= 0) leave(f)
      return true
    }
    if (f.state === 'throw') {
      f.vx = f.vy = 0
      if (o.state !== 'caught') { leave(f); return true }
      // 搶按攻擊或重斬就能掙脫；暈眩時不行
      if (!o.helpless && f.t < THROW.escape && Math.min(o.attackAge, o.powerAge) < 0.09) {
        o.attackBuf = o.powerBuf = 0
        bounceApart('throwBreak')
        return true
      }
      o.stun = 0.2
      const lift = Math.min(1, f.t / 0.16)
      o.x += (f.x + f.facing * 0.8 - o.x) * 0.25
      o.y = f.y + lift * 0.75
      if (inp.x) f.dir = Math.sign(inp.x)
      f.aim = inp.down ? 'down' : inp.jump ? 'up' : f.dir === -f.facing ? 'back' : 'forward'
      if (f.t >= THROW.hold) {
        if (f.aim === 'back') f.facing = -f.facing
        f.jumpBuf = 0
        const c = THROW[f.aim]
        const dir = f.facing
        setState(f, 'throwEnd')
        emit('throw', { id: o.id, by: f.id, x: f.x, y: f.y, aim: f.aim, facing: dir })
        o.x = f.x + dir * 0.7
        hurt(o, f, { ...c, dir, heavy: true, source: 'throw', x: o.x, y: o.y + 0.9 })
      }
      return true
    }
    if (f.state === 'throwEnd') {
      f.vx = approach(f.vx, 0, 40 * DT)
      if (f.t >= (f.aim === 'down' ? 0.12 : 0.2)) leave(f)
      return true
    }
    if (f.state === 'super') {
      if (f.id === 0) superRush(f, o)
      else superBeam(f, o)
      return true
    }
    if (f.state === 'superHit') {
      f.vx = f.vy = 0
      if (o.state !== 'caught') {
        leave(f)
        return true
      }
      o.stun = 0.2
      o.x += (f.x + f.facing * 1.05 - o.x) * 0.25
      o.y += (f.y - o.y) * 0.25
      const c = SUPER.rush
      if (f.ticks < c.hits && f.t >= f.ticks * c.gap) {
        superTick(f, o, c.dmg)
      } else if (f.t >= c.hits * c.gap + 0.24) {
        superFinish(f, o)
        setState(f, 'superEnd')
      }
      return true
    }
    if (f.state === 'superEnd') {
      f.vx = approach(f.vx, 0, 40 * DT)
      if (f.t >= (f.whiff ? SUPER.rush.end : 0.3)) leave(f)
      return true
    }
    return false
  }

  function superTick(f, o, dmg) {
    f.ticks += 1
    o.damage = Math.min(999, o.damage + dmg)
    o.lastHitBy = f.id
    f.stats.dealt += dmg
    f.stats.hits += 1
    f.combo += 1
    f.stats.maxCombo = Math.max(f.stats.maxCombo, f.combo)
    sim.freeze = Math.max(sim.freeze, 0.018)
    emit('superTick', { id: o.id, by: f.id, x: o.x - f.facing * 0.2, y: o.y + 0.5 + rnd() * 0.9, dir: f.facing, n: f.ticks, combo: f.combo })
  }

  function superFinish(f, o) {
    const c = SUPER.finish
    hurt(o, f, { ...c, dir: f.facing, heavy: true, source: 'super', x: o.x, y: o.y + 0.9 })
    sim.freeze = Math.max(sim.freeze, 0.24)
  }

  const hold = (f, o) => {
    o.move = null
    o.charge = 0
    o.ground = null
    o.stun = 0.2
    o.vx = o.vy = 0
    o.facing = -f.facing
    f.combo = o.state === 'hitstun' ? f.combo : 0
    setState(o, 'caught')
  }

  function superRush(f, o) {
    const c = SUPER.rush
    f.vy = 0
    if (f.t < c.start) return
    f.vx = f.facing * c.speed
    const box = { x: f.x + f.facing * 0.6, lo: Math.min(f.x, f.x + f.facing * 0.7), hi: Math.max(f.x, f.x + f.facing * 0.7), y: f.y + 0.85, r: 0.75 }
    if (targetable(o) && overlapsBody(box, o)) {
      f.vx = 0
      f.whiff = true
      if (tryGuard(o, f, 16, 1.4, o.x, o.y + 0.9)) {
        if (f.state === 'super') setState(f, 'superEnd')
        return
      }
      f.whiff = false
      f.ground = null
      hold(f, o)
      setState(f, 'superHit')
      return
    }
    if (f.t > c.start + c.dash) {
      f.whiff = true
      f.vx *= 0.3
      setState(f, 'superEnd')
    }
  }

  function superBeam(f, o) {
    const c = SUPER.beam
    f.vx = f.vy = 0
    if (f.t < c.start) return
    if (f.t - DT < c.start) emit('beam', { id: f.id, x: f.x, y: f.y })
    const done = f.t >= c.start + c.active
    if (!done && f.t >= c.start + f.grip * c.gap) {
      f.grip += 1
      const a = f.x + f.facing * 0.5
      const b = f.x + f.facing * c.length
      const box = { x: b, lo: Math.min(a, b), hi: Math.max(a, b), y: f.y + 0.85, r: c.half }
      if (targetable(o) && overlapsBody(box, o)) {
        if (o.state === 'guard') {
          tryGuard(o, f, 3.4, 1, o.x, o.y + 0.9)
        } else {
          if (o.state !== 'caught') hold(f, o)
          o.stun = c.gap + 0.05
          o.vx = f.facing * 2.6
          superTick(f, o, c.dmg)
        }
      }
    }
    if (done) {
      if (o.state === 'caught') superFinish(f, o)
      f.whiff = !f.ticks
      setState(f, 'superEnd')
    }
  }

  function control(f, inp) {
    f.jumpBuf = inp.jumpPress ? BUFFER : f.jumpBuf - DT
    f.attackBuf = inp.attackPress ? BUFFER : f.attackBuf - DT
    f.powerBuf = inp.powerPress ? BUFFER : f.powerBuf - DT
    f.attackAge = inp.attackPress ? 0 : f.attackAge + DT
    f.powerAge = inp.powerPress ? 0 : f.powerAge + DT
    f.waveCd -= DT
    f.hangLock -= DT
    f.safe -= DT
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

    // 空中往回推時煞車更快，走過頭還救得回來
    let accel = f.ground ? 95 : inp.x * f.vx < 0 ? 85 : 48
    let want = inp.x * RUN
    let turn = false

    // 快速點兩下同一方向
    f.dashCd -= DT
    f.tapAge += DT
    // 搖桿停在臨界值附近時會抖動，放開要回到更中間才算，免得自己衝出去
    const push = Math.abs(inp.x) > (Math.sign(inp.x) === f.lastX ? 0.25 : 0.5) ? Math.sign(inp.x) : 0
    let dashTo = 0
    if (push && push !== f.lastX) {
      if (push === f.tapDir && f.tapAge < DASH.tap) { dashTo = push; f.tapDir = 0 } else { f.tapDir = push; f.tapAge = 0 }
    }
    if (inp.dashPress) dashTo = Math.sign(inp.x) || f.facing // 手機的衝刺鍵
    f.lastX = push

    if (specialState(f, inp)) return

    // 能量滿時，攻擊與重擊同時按下就發動必殺技
    const canSuper = ['free', 'charge', 'guard'].includes(f.state) || (f.state === 'attack' && !f.hit && f.t < 0.12)
    if (f.gauge >= GAUGE_MAX && canSuper && f.attackAge < 0.12 && f.powerAge < 0.12) {
      startSuper(f)
      return
    }
    // 能量沒滿時同時按下是抓人
    if (f.gauge < GAUGE_MAX && f.ground && canSuper && f.move !== 'grab' && f.attackAge < 0.1 && f.powerAge < 0.1) {
      f.attackBuf = f.powerBuf = 0
      f.attackAge = f.powerAge = 9
      f.charge = 0
      startMove(f, 'grab')
      return
    }
    if (dashTo && f.state === 'free' && f.dashCd <= 0 && (f.ground || f.airDash)) {
      f.dashAir = !f.ground
      f.facing = f.dir = dashTo
      f.dashCd = DASH.cd
      if (f.dashAir) { f.airDash = false; f.safe = DASH.safe }
      setState(f, 'dash')
      emit('dash', { id: f.id, x: f.x, y: f.y, dir: dashTo, air: f.dashAir })
    }
    if (f.state === 'dash') {
      f.vx = f.dir * (f.dashAir ? DASH.airSpeed : DASH.speed)
      // 地上衝刺會在平台邊緣煞住，不會自己衝出去
      if (f.ground && Math.abs(f.x + f.vx * DT - f.ground.x) > f.ground.half && (f.x - f.ground.x) * f.vx > 0) f.vx = 0
      if (f.dashAir) f.vy = 0
      else if (f.attackBuf > 0 && f.ground) {
        f.attackBuf = 0
        startMove(f, 'dashHit')
        return
      }
      if (f.jumpBuf > 0 && !f.dashAir) { setState(f, 'free'); doJump(f) }
      else if (f.t >= (f.dashAir ? DASH.airTime : DASH.time)) { if (f.vx) f.vx = f.dir * RUN; setState(f, 'free') }
      return
    }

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
        if (f.ground) startMove(f, inp.down ? 'upper' : 'jab1')
        else if (inp.down) {
          startMove(f, 'spike')
          f.vy = 5
        } else startMove(f, 'spin')
      } else if (f.powerBuf > 0 && f.ground && inp.down) {
        f.powerBuf = 0
        if (f.waveCd <= 0) {
          f.waveCd = 1.1
          if (inp.x) f.facing = Math.sign(inp.x)
          startMove(f, 'wave')
        }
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
        if (f.move === 'wave' && f.ground) {
          sim.waves.push({ id: sim.nextId++, owner: f.id, dir: f.facing, x: f.x + f.facing * 0.7, y: f.y, px: f.x, py: f.y, life: 0.6, plat: f.ground })
          emit('wave', { id: f.id, x: f.x + f.facing * 0.7, y: f.y })
        }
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
      } else if (f.attackBuf > 0) {
        f.attackBuf = 0
        startMove(f, 'upper')
      } else if (f.powerBuf > 0 && f.waveCd <= 0) {
        f.powerBuf = 0
        f.waveCd = 1.1
        startMove(f, 'wave')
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

  const HELD = ['hang', 'climb', 'perch']

  function moveFighter(f, inp) {
    if (HELD.includes(f.state)) return
    if (['caught', 'superHit', 'super', 'throw'].includes(f.state)) {
      f.x += f.vx * DT
      if (f.ground) {
        f.x += f.ground.dx
        f.y += f.ground.dy
        if (Math.abs(f.x - f.ground.x) > f.ground.half + FOOTING) f.ground = null
      }
      return
    }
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
      if (Math.abs(f.x - f.ground.x) > f.ground.half + FOOTING) f.ground = null
      else f.vy = 0
    }
    if (!f.ground && f.vy <= 0) {
      for (const p of sim.platforms) {
        if (f.dropping > 0 && !p.main) continue
        if (Math.abs(f.x - p.x) < p.half + FOOTING && oldY >= p.y - Math.max(0, p.dy) - 0.06 && f.y <= p.y) {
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
          f.airPower = f.airDash = true
          f.hangs = 2
          if (f.state === 'hitstun' && f.launch > 9) {
            setState(f, 'down')
            emit('downed', { id: f.id, x: f.x, y: f.y })
          }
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
      const edge = MAIN.half + 0.36
      if (Math.abs(f.x) < edge) {
        const side = Math.sign(f.x) || 1
        if (Math.abs(f.x) > MAIN.half - 1.2) {
          // 平順地滑出島邊，不要瞬間位移
          f.x = side * Math.min(edge, Math.abs(f.x) + 7 * DT)
          if (f.vx * side < 0) f.vx = 0
        } else if (f.vy > 0) f.vy = 0
      }
    }
    // 掉到島邊會抓住邊緣；按住「下」或往外推就不抓
    const side = Math.sign(f.x)
    const rival = sim.fighters[1 - f.id]
    if (!f.ground && f.state === 'free' && f.vy < 1 && f.hangs > 0 && f.hangLock <= 0 && !inp.down && inp.x * side <= 0 &&
      Math.abs(f.x) > MAIN.half && Math.abs(f.x) < MAIN.half + (inp.x ? 1.5 : 0.95) && f.y < -0.55 && f.y > -2.7 &&
      !(HELD.includes(rival.state) && rival.side === side)) {
      f.side = side
      f.hangs -= 1
      f.jumps = 1
      f.airPower = f.airDash = true
      f.vx = f.vy = 0
      f.safe = 0.4
      setState(f, 'hang')
      emit('hang', { id: f.id, x: side * MAIN.half, y: 0 })
    }
  }

  function knockOut(f) {
    const o = sim.fighters[1 - f.id]
    emit('ko', {
      id: f.id,
      by: f.lastHitBy,
      x: clamp(f.x, -BLAST.x, BLAST.x),
      y: clamp(f.y, BLAST.bottom, BLAST.top),
      last: f.stocks <= 1,
      fell: f.y < BLAST.bottom + 0.5
    })
    if (f.lastHitBy < 0) f.stats.falls += 1
    f.stocks -= 1
    f.stats.lost += 1
    o.combo = 0
    const fresh = makeFighter(f.id, f.id === 0 ? -3.2 : 3.2)
    Object.assign(f, fresh, { stocks: f.stocks, stats: f.stats, gauge: f.gauge, y: 11.4, py: 11.4, respawn: 1.1 })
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
      if (!targetable(f)) continue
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

    // 地面衝擊波：貼著平台前進，到邊緣消失，可格擋、可跳過
    for (const w of sim.waves) {
      w.life -= DT
      w.x += w.dir * 11 * DT + w.plat.dx
      w.y = w.plat.y
      if (Math.abs(w.x - w.plat.x) > w.plat.half) w.life = 0
      const f = sim.fighters[1 - w.owner]
      if (w.life > 0 && targetable(f) && overlapsBody({ x: w.x, y: w.y + 0.3, r: 0.42 }, f)) {
        w.life = 0
        const m = MOVES.wave
        const by = sim.fighters[w.owner]
        if (!tryGuard(f, null, m.dmg, 1, w.x, w.y + 0.5)) {
          hurt(f, by, { dmg: m.dmg, kb: m.kb, grow: m.grow, angle: m.angle, dir: w.dir, source: 'wave', x: w.x, y: w.y + 0.5 })
        }
      }
    }
    sim.waves = sim.waves.filter((w) => w.life > 0)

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
        if (h && !f.bombHit && (clamp(b.x, h.lo, h.hi) - b.x) ** 2 + (h.y - b.y) ** 2 < (h.r + b.r + 0.15) ** 2) {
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
        } else if (b.owner >= 0 && b.owner !== f.id && b.hot > 0 && targetable(f) && overlapsBody({ x: b.x, y: b.y, r: b.r + 0.1 }, f)) {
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
      if (!p.def) continue
      const ox = p.x
      const oy = p.y
      ;[p.x, p.y] = platAt(p.def, sim.time)
      p.dx = p.x - ox
      p.dy = p.y - oy
    }
  }

  const IDLE = { x: 0, down: false, jump: false, power: false }

  sim.step = (inputs) => {
    for (const o of [...sim.fighters, ...sim.bombs, ...sim.pickups, ...sim.waves]) {
      o.px = o.x
      o.py = o.y
    }
    // 必殺技演出：雙方靜止，但對手仍可預先輸入防禦
    if (sim.cine > 0) {
      sim.cine -= DT
      if (sim.cine > 0) return
    }
    // 頓幀期間仍記住按鍵，才不會吃掉輸入
    if (sim.freeze > 0) {
      sim.freeze -= DT
      sim.fighters.forEach((f, i) => {
        const inp = inputs[i]
        if (inp.jumpPress) f.jumpBuf = BUFFER
        if (inp.attackPress) { f.attackBuf = BUFFER; f.attackAge = 0 }
        if (inp.powerPress) { f.powerBuf = BUFFER; f.powerAge = 0 }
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
          setState(f, 'perch')
          f.invul = 1.3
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

    if (sim.phase === 'fight') { resolveHits(); resolveGrabs() }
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
