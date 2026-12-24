// 砲彈對決的規則與物理。不碰畫面，固定以 1/120 秒前進，所以更新率不影響手感，也能直接用 node 測試。
import { clamp, createRandom, DT } from '../../shared/arcade/core.js'

export const STEP = DT
export const W = 1600
export const H = 900
export const CENTER = W / 2
export const COL = 4 // 地形每一欄的寬度
const COLS = W / COL + 1

export const RULES = {
  hp: 100, wins: 2, maxRounds: 5,
  tideAt: 60, tideSpeed: 9, water: 852, waterTop: 300,
  gap: 84, // 中線兩側的禁區
  move: 200, gravity: 800, tankGravity: 1700,
  angleMin: 8, angleMax: 86,
  chargeRate: 120, minSpeed: 330, speedPerPower: 8.5,
  reload: 0.55, shield: 0.3, shieldCd: 1.5, shieldR: 74,
  tankR: 42, tankH: 34,
  crit: 92, // 蓄力到這個值以上放開就是會心砲
  perfect: 0.1, // 開盾後這段時間內接到就是完美反彈
  dashTap: 0.26, dashTime: 0.18, dashSpeed: 980, dashCd: 1.6
}

export const AMMO = {
  normal: { name: '砲彈', r: 14, direct: 22, splash: 17, blast: 96, dig: 62 },
  triple: { name: '三連彈', shots: 2, r: 11, direct: 12, splash: 9, blast: 70, dig: 40 },
  mega: { name: '巨無霸', shots: 1, r: 28, direct: 38, splash: 30, blast: 170, dig: 118 },
  ice: { name: '冰凍彈', shots: 2, r: 15, direct: 14, splash: 10, blast: 112, dig: 34, freeze: 1.3 },
  drill: { name: '鑽地彈', shots: 2, r: 15, direct: 26, splash: 20, blast: 112, dig: 84, pierce: 230 },
  meteor: { name: '流星', r: 21, direct: 13, splash: 10, blast: 100, dig: 50 }
}
export const CRATES = ['triple', 'mega', 'ice', 'drill', 'heal']

export const STAGES = [
  { name: '青草丘', top: (d) => 690 - 210 * Math.exp(-((d / 125) ** 2)) - 34 * Math.sin(d / 95) },
  { name: '雙峰島', top: (d) => 740 - 150 * Math.exp(-(((d - 330) / 130) ** 2)) - 60 * Math.exp(-(((d - 690) / 100) ** 2)) + 70 * Math.exp(-((d / 110) ** 2)) },
  { name: '斷崖谷', top: (d) => (d < 96 ? 900 : 640 - 60 * Math.cos((d - 96) / 150) + 24 * Math.sin(d / 40)) }
]

export const freshStats = () => ({ shots: 0, hits: 0, dealt: 0, parries: 0, clashes: 0, crates: 0, supers: 0, rally: 0, crits: 0, evades: 0 })

function makeTank(id, old) {
  return {
    id, face: id === 0 ? 1 : -1,
    x: id === 0 ? 330 : W - 330, y: 0, vx: 0, vy: 0, ground: true, tossed: false,
    hp: RULES.hp, gauge: old?.gauge ?? 0, stats: old?.stats ?? freshStats(),
    angle: 50, aimHold: 0, moving: 0,
    charging: false, power: 0, chargeDir: 1, reload: 0,
    shieldT: 0, shieldCd: 0, frozen: 0, wet: 0, ko: false,
    ammo: null,
    dashT: 0, dashCd: 0, dashDir: 0, dashFrom: 0, evade: 0, tapDir: 0, tapT: 0, held: 0
  }
}

export function speedOf(power) { return RULES.minSpeed + power * RULES.speedPerPower }

export function muzzle(t, angle = t.angle) {
  const a = (angle * Math.PI) / 180
  return { x: t.x + Math.cos(a) * 66 * t.face, y: t.y - 50 - Math.sin(a) * 66, dx: Math.cos(a) * t.face, dy: -Math.sin(a) }
}

export function createSim({ seed = 1, stage = null } = {}) {
  const rng = createRandom(seed)
  const top = new Float32Array(COLS)
  let nextId = 1
  const buffered = [{ fire: false, shield: false }, { fire: false, shield: false }]

  const sim = {
    phase: 'ready', t: 0, fightT: 0, round: 0, wins: [0, 0], roundWinner: -1, winner: -1,
    stage: 0, tanks: [], shells: [], marks: [], crate: null, crateAt: 6,
    wind: 0, windTo: 0, windAt: 9, water: RULES.water, tide: false,
    hazards: [], hazardAt: 12, rings: [],
    freeze: 0, top, terrainV: 0, events: [],
    topAt, predict, step
  }
  const emit = (type, data) => sim.events.push({ type, ...data })
  const fighting = () => sim.phase === 'fight'

  function topAt(x) {
    const f = clamp(x / COL, 0, COLS - 1.001)
    const i = Math.floor(f)
    return top[i] + (top[i + 1] - top[i]) * (f - i)
  }

  function beginRound() {
    sim.round += 1
    sim.stage = stage ?? (sim.round - 1 + Math.floor(seed)) % STAGES.length
    for (let i = 0; i < COLS; i += 1) top[i] = STAGES[sim.stage].top(Math.abs(i * COL - CENTER))
    sim.terrainV += 1
    sim.tanks = [0, 1].map((i) => makeTank(i, sim.tanks[i]))
    for (const t of sim.tanks) { t.y = topAt(t.x); t.px = t.x; t.py = t.y }
    sim.shells = []
    sim.marks = []
    sim.crate = null
    sim.crateAt = 5
    sim.hazards = []
    sim.hazardAt = 11
    sim.rings = []
    sim.wind = 0
    sim.windTo = 0
    sim.windAt = 8
    sim.water = RULES.water
    sim.tide = false
    sim.freeze = 0
    sim.fightT = 0
    sim.t = 0
    sim.roundWinner = -1
    sim.phase = 'ready'
    sim.wait = sim.round === 1 ? 2.4 : 1.5
    emit('round', { n: sim.round, stage: sim.stage })
  }

  // 圓形爆炸挖掉的土，上方的土會自然落下來填補
  function dig(cx, cy, r) {
    const a = Math.max(0, Math.ceil((cx - r) / COL))
    const b = Math.min(COLS - 1, Math.floor((cx + r) / COL))
    let removed = 0
    for (let i = a; i <= b; i += 1) {
      const dx = i * COL - cx
      const half = Math.sqrt(Math.max(0, r * r - dx * dx))
      const cut = Math.max(0, cy + half - Math.max(top[i], cy - half))
      top[i] = Math.min(H + 60, top[i] + cut)
      removed += cut
    }
    if (removed > 0) sim.terrainV += 1
  }

  // 落雪堆出一座小丘，補回被炸掉的地
  function heap(cx, r, h) {
    for (let i = Math.max(0, Math.ceil((cx - r) / COL)); i <= Math.min(COLS - 1, Math.floor((cx + r) / COL)); i += 1) {
      const k = Math.cos(((i * COL - cx) / r) * (Math.PI / 2)) ** 2
      const goal = Math.max(430, Math.min(top[i], 880) - h * k)
      if (goal < top[i]) top[i] = goal
    }
    sim.terrainV += 1
  }

  // 會心：威力提高，還能撞碎普通砲彈
  function sharpen(s) {
    if (s.crit) return
    s.crit = true
    s.scale *= s.kind === 'normal' ? 1.35 : 1.2
  }

  const isMine = (kind) => kind !== 'meteor'

  // 預測落點，畫面用來畫警示圈，電腦對手用來閃躲
  function predict(s, limit = 4) {
    const p = { x: s.x, y: s.y, vx: s.vx, vy: s.vy }
    const dt = 1 / 60
    let left = s.pierce ?? 0
    for (let t = 0; t < limit; t += dt) {
      if (isMine(s.kind)) { p.vy += RULES.gravity * dt; p.vx += sim.wind * dt }
      p.x += p.vx * dt
      p.y += p.vy * dt
      if (p.x < -60 || p.x > W + 60) return null
      if (p.y >= Math.min(topAt(p.x), sim.water)) {
        if (left > 0 && p.y < sim.water) { left -= Math.hypot(p.vx, p.vy) * dt; continue }
        return { x: p.x, y: p.y, t }
      }
    }
    return null
  }

  function addShell(owner, kind, x, y, vx, vy) {
    const a = AMMO[kind]
    const s = { id: nextId++, owner, kind, x, y, px: x, py: y, vx, vy, r: a.r, scale: 1, rally: 0, age: 0, pierce: a.pierce ?? 0, digging: false, land: null }
    s.land = predict(s)
    sim.shells.push(s)
    return s
  }

  function fire(t) {
    const kind = t.ammo?.kind ?? 'normal'
    const crit = t.power >= RULES.crit
    const v = speedOf(t.power) * (kind === 'mega' ? 0.95 : 1)
    const m = muzzle(t)
    const spread = kind === 'triple' ? [-6, 0, 6] : [0]
    for (const d of spread) {
      const a = (clamp(t.angle + d, 3, 89) * Math.PI) / 180
      const s = addShell(t.id, kind, m.x, m.y, Math.cos(a) * v * t.face, -Math.sin(a) * v)
      if (crit) sharpen(s)
    }
    if (t.ammo && --t.ammo.n <= 0) t.ammo = null
    t.stats.shots += 1
    if (crit) t.stats.crits += 1
    t.reload = RULES.reload
    t.charging = false
    if (t.ground) t.vx -= t.face * (kind === 'mega' ? 210 : 60 + t.power * 0.5)
    emit('fire', { id: t.id, kind, x: m.x, y: m.y, dx: m.dx, dy: m.dy, power: t.power, crit })
    t.power = 0
  }

  function gain(t, n) {
    const before = t.gauge
    t.gauge = Math.min(100, t.gauge + n)
    if (before < 100 && t.gauge >= 100) emit('gaugeFull', { id: t.id })
  }

  function hurt(t, dmg, { by, x, y, direct = false, kind = 'normal', rally = 0, crit = false }) {
    if (!fighting() || t.ko || dmg <= 0) return
    const air = !t.ground && direct
    const n = Math.max(1, Math.round(dmg * (air ? 1.3 : 1)))
    t.hp = Math.max(0, t.hp - n)
    gain(t, n * 0.55)
    const foe = sim.tanks[by]
    if (foe && foe !== t) {
      foe.stats.dealt += n
      if (direct) foe.stats.hits += 1
      gain(foe, n * 0.38)
    }
    if (direct && t.charging) { t.charging = false; t.power = 0 }
    if (AMMO[kind]?.freeze && by !== t.id) {
      t.frozen = Math.max(t.frozen, AMMO[kind].freeze * (direct ? 1 : 0.6))
      emit('frozen', { id: t.id })
    }
    emit('hurt', { id: t.id, by, dmg: n, x, y, direct, air, kind, rally, crit, k: clamp(n / 34, 0.15, 1) })
    if (direct) sim.freeze = Math.max(sim.freeze, 0.05 + Math.min(0.08, n * 0.0022))
  }

  function explode(s, x, y, victim = null, inAir = false) {
    const a = AMMO[s.kind]
    const blast = a.blast * (1 + s.rally * 0.08) * (s.crit ? 1.12 : 1)
    s.dead = true
    emit('boom', { kind: s.kind, crit: !!s.crit, x, y, r: blast, by: s.owner, air: inAir || !!victim, soil: !victim && !inAir && y < sim.water - 4, water: !victim && !inAir && y >= sim.water - 4 })
    if (y < sim.water + 10) dig(x, y + (victim ? 46 : 0), a.dig * (s.crit ? 1.12 : 1))
    for (const t of sim.tanks) {
      const dx = t.x - x
      const dy = t.y - RULES.tankH - y
      const d = Math.hypot(dx, dy)
      const direct = t === victim
      const k = direct ? 1 : clamp(1 - (d - RULES.tankR) / (blast - 20), 0, 1)
      if (k <= 0) {
        // 衝刺離開原本會被炸到的位置，算閃過
        if (t.evade > 0 && t.id !== s.owner && Math.hypot(t.dashFrom - x, dy) < blast + 20) {
          t.evade = 0
          t.stats.evades += 1
          gain(t, 9)
          emit('evade', { id: t.id })
        }
        continue
      }
      if (t.shieldT > 0) { emit('block', { id: t.id }); continue }
      const own = t.id === s.owner
      const base = direct ? a.direct : a.splash * (0.35 + 0.65 * k)
      hurt(t, base * s.scale * (own ? 0.4 : 1), { by: s.owner, x: t.x, y: t.y - 60, direct, kind: s.kind, rally: s.rally, crit: !!s.crit })
      const push = (direct ? 330 : 250 * k) * (s.kind === 'mega' ? 1.7 : s.kind === 'meteor' ? 0.7 : 1) * (own ? 0.7 : 1)
      const ux = direct ? Math.sign(s.vx) * 0.75 : dx / (d || 1)
      t.vx += ux * push
      t.vy = Math.min(t.vy, -push * 1.05)
      t.ground = false
    }
  }

  // 反彈砲彈：挑一條能越過地形、落在對手身上的彈道，來回越多次越快越痛
  function reflect(s, t) {
    const foe = sim.tanks[1 - t.id]
    const n = s.rally + 1
    const perfect = t.shieldT > RULES.shield - RULES.perfect
    const tx = foe.x
    const ty = foe.y - RULES.tankH
    const x = t.x + t.face * 50
    const y = t.y - 62
    let vx = 0
    let vy = 0
    for (let T = Math.max(perfect ? 0.6 : 0.75, (perfect ? 1.05 : 1.35) - n * 0.12); T <= 2.2; T += 0.1) {
      vx = (tx - x) / T - (sim.wind * T) / 2
      vy = (ty - y) / T - (RULES.gravity * T) / 2
      let clear = true
      for (let u = 0.05; u < T - 0.08; u += 0.03) {
        const px = x + vx * u + (sim.wind * u * u) / 2
        const py = y + vy * u + (RULES.gravity * u * u) / 2
        if (py > topAt(px) - s.r) { clear = false; break }
      }
      if (clear) break
    }
    const kind = s.kind === 'meteor' ? 'normal' : s.kind
    Object.assign(s, { owner: t.id, kind, x, y, vx, vy, rally: n, scale: s.scale * (perfect ? 1.4 : 1.2), age: 0, pierce: 0, r: AMMO[kind].r, digging: false })
    s.land = predict(s)
    t.stats.parries += 1
    t.stats.rally = Math.max(t.stats.rally, n)
    foe.stats.rally = Math.max(foe.stats.rally, n)
    t.shieldCd = 0.12
    gain(t, perfect ? 15 : 7)
    sim.freeze = Math.max(sim.freeze, perfect ? 0.13 : 0.09)
    emit('parry', { id: t.id, x, y, n, perfect })
  }

  function startSuper(t) {
    const foe = sim.tanks[1 - t.id]
    t.gauge = 0
    t.charging = false
    t.power = 0
    t.shieldT = 0
    t.reload = 0.8
    t.stats.supers += 1
    sim.freeze = 0.85
    const slots = [-210, -140, -70, 0, 70, 140, 210]
    for (let i = slots.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      [slots[i], slots[j]] = [slots[j], slots[i]]
    }
    slots.forEach((d, i) => sim.marks.push({ by: t.id, x: foe.x + d, wait: 0.65 + i * 0.2, total: 0.65 + i * 0.2, track: false }))
    // 最後一顆會追著對手，要靠走位或護盾處理
    sim.marks.push({ by: t.id, x: foe.x, wait: 2.35, total: 2.35, track: true })
    emit('super', { id: t.id })
  }

  function stepTank(t, inp, dt) {
    const foe = sim.tanks[1 - t.id]
    t.reload = Math.max(0, t.reload - dt)
    t.shieldCd = Math.max(0, t.shieldCd - dt)
    t.shieldT = Math.max(0, t.shieldT - dt)
    t.wet = Math.max(0, t.wet - dt)
    t.dashCd = Math.max(0, t.dashCd - dt)
    t.dashT = Math.max(0, t.dashT - dt)
    t.evade = Math.max(0, t.evade - dt)
    t.tapT = Math.max(0, t.tapT - dt)
    if (t.frozen > 0) {
      t.frozen -= dt
      if (t.frozen <= 0) { t.frozen = 0; emit('thaw', { id: t.id }) }
    }
    const can = fighting() && !t.ko
    const x = can && !t.frozen ? clamp(inp.x, -1, 1) : 0
    t.moving = x

    // 同方向連點兩下衝刺，蓄力中也能用
    const side = Math.abs(inp.x) > (Math.sign(inp.x) === t.held ? 0.25 : 0.5) ? Math.sign(inp.x) : 0 // 搖桿抖動不算連點
    let dash = 0
    if (side && side !== t.held) {
      if (t.tapT > 0 && t.tapDir === side) { dash = side; t.tapT = 0 } else { t.tapDir = side; t.tapT = RULES.dashTap }
    }
    t.held = side
    if (inp.dashPress) dash = Math.sign(x) || t.tapDir || (foe.x > t.x ? -1 : 1) // 手機的衝刺鍵，沒推方向就往剛才移動的方向
    if (dash && (x || inp.dashPress) && t.ground && t.dashCd <= 0) {
      Object.assign(t, { dashT: RULES.dashTime, dashCd: RULES.dashCd, dashDir: dash, dashFrom: t.x, evade: 0.5 })
      emit('dash', { id: t.id, dir: dash, x: t.x, y: t.y })
    }

    if (can) {
      const both = (inp.firePress && inp.shield) || (inp.shieldPress && inp.fire) || (inp.firePress && inp.shieldPress)
      if (t.gauge >= 100 && both && !foe.ko) {
        startSuper(t)
        return
      }
      if (inp.shieldPress && t.shieldCd <= 0) {
        t.shieldT = RULES.shield
        t.shieldCd = RULES.shieldCd
        t.charging = false
        t.power = 0
        emit('shield', { id: t.id })
      }
      const aim = (inp.up ? 1 : 0) - (inp.down ? 1 : 0)
      // 輕點微調，按住加速
      t.aimHold = aim ? Math.min(1, t.aimHold + dt * 2) : 0
      t.angle = clamp(t.angle + aim * (22 + 62 * t.aimHold) * dt, RULES.angleMin, RULES.angleMax)

      if (!t.charging && (inp.fire || inp.firePress) && t.reload <= 0 && t.shieldT <= 0 && !t.frozen) {
        t.charging = true
        t.power = 8
        t.chargeDir = 1
        emit('charge', { id: t.id })
      } else if (t.charging) {
        if (!inp.fire) fire(t)
        else {
          t.power += RULES.chargeRate * t.chargeDir * dt
          if (t.power >= 100) { t.power = 100; t.chargeDir = -1; emit('peak', { id: t.id }) }
          if (t.power <= 8 && t.chargeDir < 0) { t.power = 8; t.chargeDir = 1 }
        }
      }
    } else if (t.charging) {
      t.charging = false
      t.power = 0
    }

    // 移動
    const dashing = t.dashT > 0 && !t.frozen && can
    const drive = dashing ? t.dashDir * RULES.dashSpeed : x * RULES.move * (t.charging ? 0.6 : 1)
    if (t.ground) {
      const rise = (topAt(t.x) - topAt(t.x + Math.sign(drive || 1) * 14)) / 14
      const climb = drive ? clamp(1 - rise * 0.45, 0.3, 1.15) : 1
      t.vx *= Math.exp(-9 * dt)
      t.x += (drive * climb + t.vx) * dt
    } else {
      if (!t.tossed) t.vx *= Math.exp(-0.9 * dt)
      t.x += (t.vx + (t.tossed ? 0 : drive * (dashing ? 0.8 : 0.5))) * dt
    }
    const lo = t.id === 0 ? 46 : CENTER + RULES.gap
    const hi = t.id === 0 ? CENTER - RULES.gap : W - 46
    if (t.x < lo || t.x > hi) { t.x = clamp(t.x, lo, hi); t.vx *= -0.3 }

    const floor = topAt(t.x)
    if (t.ground && floor - t.y < 9) {
      t.y = floor
      t.vy = 0
    } else {
      t.ground = false
      t.vy += RULES.tankGravity * dt
      t.y += t.vy * dt
      if (t.vy >= 0 && t.y >= floor) {
        const speed = t.vy
        t.y = floor
        t.vy = 0
        t.ground = true
        t.tossed = false
        if (speed > 160) emit('land', { id: t.id, x: t.x, y: t.y, k: clamp(speed / 900, 0.1, 1) })
      }
    }

    // 落水：扣血後被水泡彈回最近的陸地
    if (t.y > sim.water + 12 && t.vy >= 0) {
      let best = null
      for (let px = lo + 20; px <= hi - 20; px += 12) {
        if (topAt(px) < sim.water - 26 && (best === null || Math.abs(px - t.x) < Math.abs(best - t.x))) best = px
      }
      emit('splash', { id: t.id, x: t.x, y: sim.water })
      t.y = sim.water + 8
      const up = 860
      t.vy = -up
      t.ground = false
      t.tossed = true
      t.vx = best === null ? 0 : (best - t.x) / ((2 * up) / RULES.tankGravity)
      if (t.wet <= 0) {
        t.wet = 0.4
        hurt(t, 14, { by: -1, x: t.x, y: t.y - 60, kind: 'water' })
      }
    }
  }

  function stepShell(s, dt) {
    s.age += dt
    const ballistic = isMine(s.kind)
    if (ballistic && !s.digging) { s.vy += RULES.gravity * dt; s.vx += sim.wind * dt }
    const slow = s.digging ? 0.5 : 1
    s.x += s.vx * dt * slow
    s.y += s.vy * dt * slow
    if (s.x < -80 || s.x > W + 80) { s.dead = true; return }

    const c = sim.crate
    if (c && s.kind !== 'meteor' && Math.hypot(s.x - c.x, s.y - c.y) < 46 + s.r) claimCrate(s)

    for (const g of sim.rings) {
      if (s.crit || s.kind === 'meteor' || Math.abs(s.x - g.x) > 16 + Math.abs(s.vx) * dt || Math.abs(s.y - g.y) > 58) continue
      sharpen(s)
      gain(sim.tanks[s.owner], 4)
      emit('ring', { id: s.owner, x: g.x, y: g.y })
    }

    for (const t of sim.tanks) {
      if (t.ko || (t.id === s.owner && s.age < 0.35)) continue
      const d = Math.hypot(s.x - t.x, s.y - (t.y - RULES.tankH))
      if (t.shieldT > 0 && t.id !== s.owner && d < RULES.shieldR + s.r) { reflect(s, t); return }
      if (d < RULES.tankR + s.r) { explode(s, s.x, s.y, t); return }
    }

    const ground = topAt(s.x)
    if (s.y >= sim.water) { explode(s, s.x, sim.water); return }
    if (s.y + s.r * 0.6 >= ground) {
      if (s.pierce > 0) {
        if (!s.digging) { s.digging = true; emit('drill', { x: s.x, y: ground }) }
        s.pierce -= Math.hypot(s.vx, s.vy) * dt * slow
        dig(s.x, s.y, 15)
      } else explode(s, s.x, Math.min(s.y, ground + 6))
    } else if (s.digging) s.digging = false
  }

  function claimCrate(s) {
    const c = sim.crate
    const t = sim.tanks[s.owner]
    sim.crate = null
    sim.crateAt = sim.fightT + 7 + rng() * 3
    t.stats.crates += 1
    gain(t, 10)
    if (c.kind === 'heal') t.hp = Math.min(RULES.hp, t.hp + 22)
    else t.ammo = { kind: c.kind, n: AMMO[c.kind].shots }
    emit('crate', { id: t.id, kind: c.kind, x: c.x, y: c.y })
  }

  function clashes() {
    const list = sim.shells
    for (let i = 0; i < list.length; i += 1) {
      for (let j = i + 1; j < list.length; j += 1) {
        const a = list[i]
        const b = list[j]
        if (a.dead || b.dead || a.owner === b.owner || a.digging || b.digging) continue
        if (Math.hypot(a.x - b.x, a.y - b.y) > a.r + b.r + 8) continue
        const x = (a.x + b.x) / 2
        const y = (a.y + b.y) / 2
        // 巨無霸輾過會心砲，會心砲撞碎普通砲彈
        const rank = (s) => (s.kind === 'mega' ? 2 : s.crit ? 1 : 0)
        const big = rank(a) > rank(b) ? a : rank(b) > rank(a) ? b : null
        if (big) (big === a ? b : a).dead = true
        else { a.dead = true; b.dead = true }
        for (const t of sim.tanks) { t.stats.clashes += 1; gain(t, 2) }
        sim.freeze = Math.max(sim.freeze, 0.06)
        emit('clash', { x, y, crush: !!big })
      }
    }
  }

  // 場地機關：兩邊位置對稱，先預告再發生
  function startHazard() {
    const first = sim.fightT < 13
    sim.hazardAt = sim.fightT + 13 + rng() * 3
    if (sim.stage === 0) {
      sim.rings = [-1, 1].map((k) => ({ x: CENTER + k * 235, y: 300, t: 0, life: 9 }))
      emit('hazard', { kind: 'ring', first })
      return
    }
    const kind = sim.stage === 1 ? 'snow' : 'geyser'
    const aim = Math.abs(sim.tanks[rng() < 0.5 ? 0 : 1].x - CENTER)
    for (let i = 0; i < 2; i += 1) {
      const d = clamp(i ? aim + (rng() < 0.5 ? -1 : 1) * (150 + rng() * 120) : aim + (rng() - 0.5) * 70, 130, 730)
      const wait = 1.5 + i * 0.7
      for (const k of [-1, 1]) sim.hazards.push({ kind, x: CENTER + k * d, wait, total: wait, live: 0 })
    }
    emit('hazard', { kind, first })
  }

  function stepHazards(dt) {
    if (sim.fightT > sim.hazardAt) startHazard()
    for (const g of sim.rings) { g.t += dt; g.y = 300 + Math.sin(g.t * 1.3) * 120 }
    sim.rings = sim.rings.filter((g) => g.t < g.life)
    for (const h of sim.hazards) {
      if (h.wait > 0) {
        h.wait -= dt
        if (h.wait > 0) continue
        const y = Math.min(topAt(h.x), sim.water)
        h.live = h.kind === 'geyser' ? 0.55 : 0
        emit(h.kind, { x: h.x, y })
        for (const t of sim.tanks) {
          const dx = t.x - h.x
          if (t.ko || Math.abs(dx) > 74 || t.y < y - 230) continue
          if (t.shieldT > 0) { emit('block', { id: t.id }); continue }
          hurt(t, h.kind === 'geyser' ? 12 : 9, { by: -1, x: t.x, y: t.y - 60, kind: h.kind })
          t.vx += Math.sign(dx || t.face) * 90
          t.vy = Math.min(t.vy, h.kind === 'geyser' ? -760 : -240)
          t.ground = false
        }
        if (h.kind === 'snow') heap(h.x, 96, 64)
      } else h.live -= dt
      // 岩漿柱會把經過的砲彈往上頂
      if (h.live > 0) for (const s of sim.shells) if (s.kind !== 'meteor' && Math.abs(s.x - h.x) < 46) s.vy -= 2600 * dt
    }
    sim.hazards = sim.hazards.filter((h) => h.wait > 0 || h.live > 0)
  }

  function stepWorld(dt) {
    stepHazards(dt)
    // 風
    if (sim.fightT > sim.windAt) {
      sim.windAt = sim.fightT + 9 + rng() * 3
      sim.windTo = Math.round((rng() * 2 - 1) * 5) * 26
      emit('wind', { to: sim.windTo })
    }
    sim.wind += clamp(sim.windTo - sim.wind, -90 * dt, 90 * dt)
    // 漲潮
    if (!sim.tide && sim.fightT > RULES.tideAt) { sim.tide = true; emit('tide', {}) }
    if (sim.tide) sim.water = Math.max(RULES.waterTop, sim.water - RULES.tideSpeed * dt)
    // 空投
    if (!sim.crate && sim.fightT > sim.crateAt) {
      sim.crate = { kind: CRATES[Math.floor(rng() * CRATES.length)], x: CENTER + (rng() * 2 - 1) * 70, y: -60, to: 200 + rng() * 110, t: 0 }
      emit('drop', { kind: sim.crate.kind })
    }
    const c = sim.crate
    if (c) {
      c.t += dt
      const goal = c.t > 14 ? -120 : c.to + Math.sin(c.t * 1.6) * 12
      c.y += (goal - c.y) * (1 - Math.exp(-1.6 * dt))
      c.x = clamp(c.x + sim.wind * 0.12 * dt, CENTER - 170, CENTER + 170)
      if (c.t > 17) { sim.crate = null; sim.crateAt = sim.fightT + 4 }
    }
  }

  function step(inputs) {
    const dt = STEP
    // 打擊停頓：畫面照跑，物理暫停
    if (sim.freeze > 0) {
      sim.freeze = Math.max(0, sim.freeze - dt)
      // 停頓期間按下的鍵先記著，恢復後立刻生效
      inputs.forEach((p, i) => { buffered[i].fire ||= p.firePress; buffered[i].shield ||= p.shieldPress })
      return
    }
    if (sim.phase === 'over') return
    inputs = inputs.map((p, i) => ({ ...p, firePress: p.firePress || buffered[i].fire, shieldPress: p.shieldPress || buffered[i].shield }))
    for (const b of buffered) b.fire = b.shield = false
    for (const o of sim.tanks) { o.px = o.x; o.py = o.y }
    for (const o of sim.shells) { o.px = o.x; o.py = o.y }
    sim.t += dt

    if (sim.phase === 'ready') {
      for (const t of sim.tanks) stepTank(t, IDLE, dt)
      const left = Math.ceil((sim.wait - sim.t) / 0.8)
      if (sim.round === 1 && left > 0 && left !== Math.ceil((sim.wait - sim.t + dt) / 0.8)) emit('count', { n: left })
      if (sim.t >= sim.wait) { sim.phase = 'fight'; sim.t = 0; emit('go', {}) }
      return
    }
    if (fighting()) {
      sim.fightT += dt
      stepWorld(dt)
    }

    // 輪流先算，雙方沒有先後手差別
    const flip = Math.round(sim.t / dt) % 2
    for (const i of flip ? [1, 0] : [0, 1]) stepTank(sim.tanks[i], inputs[i] ?? IDLE, dt)

    for (const m of sim.marks) {
      m.wait -= dt
      if (m.track && m.wait > 0.35) m.x = sim.tanks[1 - m.by].x
      if (m.wait <= 0) {
        m.dead = true
        const lean = m.by === 0 ? 1 : -1
        const gy = Math.min(topAt(m.x), sim.water)
        const T = (gy + 90) / 1150
        addShell(m.by, 'meteor', m.x - lean * 330 * T, -90, lean * 330, 1150)
      }
    }
    sim.marks = sim.marks.filter((m) => !m.dead)

    // 同一時間爆炸的砲彈，傷害全部算完才判定勝負
    for (const s of [...sim.shells]) if (!s.dead) stepShell(s, dt)
    clashes()
    if (Math.round(sim.t / dt) % 8 === 0) for (const s of sim.shells) if (!s.dead) s.land = predict(s)
    sim.shells = sim.shells.filter((s) => !s.dead)

    if (fighting() && sim.tanks.some((t) => t.hp <= 0)) endRound()
    else if (sim.phase === 'roundEnd' && sim.t > (isLast() ? 1.2 : 2.6)) {
      if (isLast()) {
        sim.phase = 'over'
        sim.winner = sim.wins[0] === sim.wins[1] ? -1 : sim.wins[0] > sim.wins[1] ? 0 : 1
        emit('over', { winner: sim.winner })
      } else beginRound()
    }
  }

  const isLast = () => Math.max(...sim.wins) >= RULES.wins || sim.round >= RULES.maxRounds

  function endRound() {
    const [a, b] = sim.tanks
    sim.roundWinner = a.hp <= 0 && b.hp <= 0 ? -1 : b.hp <= 0 ? 0 : 1
    if (sim.roundWinner >= 0) sim.wins[sim.roundWinner] += 1
    sim.marks = []
    sim.hazards = []
    sim.rings = []
    for (const t of sim.tanks) {
      t.charging = false
      if (t.hp <= 0) { t.ko = true; t.vy = -560; t.ground = false; t.frozen = 0; emit('ko', { id: t.id, x: t.x, y: t.y - 30 }) }
    }
    sim.phase = 'roundEnd'
    sim.t = 0
    emit('roundEnd', { winner: sim.roundWinner, last: isLast() })
  }

  beginRound()
  return sim
}

export const IDLE = Object.freeze({ x: 0, up: false, down: false, fire: false, firePress: false, shield: false, shieldPress: false })
