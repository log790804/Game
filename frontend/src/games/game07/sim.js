// 空氣曲棍球：抓球射門、衝撞、完美回擊、火球與場上道具。x 為長軸，玩家 1 在左、玩家 2 在右。
import { approach, BUFFER, chord, clamp, createCore, damp, DT, gain, noInput } from '../../shared/arcade/core.js'

export const RINK = { w: 9.4, h: 5.2, goal: 2 }
export const R = { puck: 0.46, mallet: 0.82, bumper: 0.6 }
export const TARGET = 7
export const BUMPERS = [{ x: 0, y: 3.1 }, { x: 0, y: -3.1 }]
export const FRENZY_AT = 50
const MAX_PUCK = 27
export const SWEET = [0.6, 0.8] // 吸住多久後放開是會心射門
const WHIFF = 0.4 // 連續落空時，每次多等的秒數（最多三次）
const FIELD = 0.34 // 按一下吸球，力場張開多久
const PERFECT = 0.1 // 衝撞後多久內碰到來球算完美回擊

const makeMallet = (id) => ({
  id, x: id ? 6 : -6, y: 0, px: 0, py: 0, vx: 0, vy: 0, dirX: id ? -1 : 1, dirY: 0,
  dash: 0, dashCd: 0, hold: null, holdT: 0, catchCd: 0, reach: 0, whiff: 0, dryT: 0, gauge: 0, fire: false, big: 0, wall: 0, stun: 0, ice: 0, field: 0, dashBuf: 0, catchBuf: 0, ix: 0, iy: 0,
  stats: { hits: 0, saves: 0, best: 0, shots: 0, fires: 0, perfects: 0 }
})
const makePuck = (id, x = 0, y = 0) => ({ id, x, y, px: x, py: y, vx: 0, vy: 0, fire: 0, by: -1, extra: false, spin: 0, rest: 0, heat: 0, sharp: 0, banks: 0, last: '' })

export function createSim({ seed = 1 } = {}) {
  const sim = createCore({ seed }, { score: [0, 0], serve: 0, rally: 0, pucks: [], items: [], itemIn: 7, frenzy: false, clock: 0 })
  sim.players = [makeMallet(0), makeMallet(1)]
  sim.moving = () => [...sim.players, ...sim.pucks]
  sim.pucks = [makePuck(0)]

  const speedCap = () => Math.min(MAX_PUCK, 16 + (sim.frenzy ? 4 : 0) + sim.rally * 0.5 + (sim.score[0] + sim.score[1]) * 0.35)
  const radius = (p) => R.mallet * (p.big > 0 ? 1.45 : 1)

  function serve(to) {
    const x = to < 0 ? 0 : to ? 2.6 : -2.6
    // 狂熱時間一次發兩顆球，左右對稱才公平
    sim.pucks = sim.frenzy
      ? [makePuck(sim.nextId++, -2.6, 0), makePuck(sim.nextId++, 2.6, 0)]
      : [makePuck(sim.nextId++, x, 0)]
    sim.serve = 0.8
    sim.rally = 0
    for (const p of sim.players) {
      p.hold = null
      p.fire = false
    }
  }

  function goal(puck, by) {
    sim.score[by] += 1
    // 進球方式：烏龍球、火球、完美回擊、會心射門、反彈
    const kind = puck.by === 1 - by ? 'own' : puck.fire > 0 ? 'fire' : puck.last || (puck.banks ? 'bank' : '')
    sim.emit('goal', { id: by, x: puck.x, y: puck.y, fire: puck.fire > 0, kind, score: [...sim.score] })
    sim.hitstop(0.18)
    puck.dead = true
    // 落後越多，能量補得越多
    gain(sim, sim.players[1 - by], 12 + 3 * Math.max(0, sim.score[by] - sim.score[1 - by]))
    if (sim.score[by] >= TARGET) sim.finish(by)
    else if (sim.score[by] === TARGET - 1) sim.emit('matchPoint', { id: by })
    if (sim.phase === 'over') return
    if (sim.pucks.every((q) => q.dead)) serve(1 - by)
  }

  function control(p, inp, o) {
    p.dash -= DT
    p.dashCd -= DT
    p.catchCd -= DT
    p.big -= DT
    p.stun -= DT
    p.ice -= DT
    const open = p.field > 0
    p.field -= DT
    p.dryT -= DT
    // 連續落空要等更久，連點就不如看準時機；停手一下就恢復正常
    if (open && p.field <= 0 && !p.hold) { p.catchCd += WHIFF * p.whiff; p.whiff = Math.min(3, p.whiff + 1) }
    if (p.catchCd < -1) p.whiff = 0
    p.dashBuf -= DT
    p.catchBuf -= DT
    if (p.stun > 0) inp = noInput()
    if (!p.hold) p.grabY = null
    if (inp.to) inp = steer(p, inp)
    const len = Math.hypot(inp.x, inp.y)
    const ix = len ? inp.x / Math.max(1, len) : 0
    const iy = len ? inp.y / Math.max(1, len) : 0
    if (len) { p.dirX = inp.x / len; p.dirY = inp.y / len }
    p.ix = ix
    p.iy = iy
    // 冷卻中提早按也算數
    if (inp.attackPress) p.dashBuf = BUFFER
    if (inp.powerPress) {
      p.catchBuf = BUFFER
      if (!p.hold && p.catchCd > BUFFER && p.field <= 0 && p.dryT <= 0) { p.dryT = 0.5; sim.emit('dry', { id: p.id, x: p.x, y: p.y }) }
    }
    if (chord(p, inp) && p.gauge >= 100) {
      p.gauge = 0
      p.fire = true
      p.stats.fires += 1
      sim.hitstop(0.35)
      sim.emit('super', { id: p.id, x: p.x, y: p.y })
    }
    if (p.dashBuf > 0 && p.dashCd <= 0 && !p.hold) {
      p.dashBuf = 0
      // 沒按方向時，自動朝附近的球衝
      if (!len) {
        const q = nearest(p)
        if (q) { const d = Math.hypot(q.x - p.x, q.y - p.y) || 1; p.dirX = (q.x - p.x) / d; p.dirY = (q.y - p.y) / d }
      }
      p.dash = 0.15
      p.dashCd = 0.55
      p.vx = p.dirX * 24
      p.vy = p.dirY * 24
      sim.emit('dash', { id: p.id, x: p.x, y: p.y })
    }
    // 重擊鍵：張開一瞬間的力場，抓住靠近的球。落空要等一下才能再抓，所以要看準時機
    if (p.catchBuf > 0 && p.catchCd <= 0 && !p.hold && p.field <= 0) {
      p.catchBuf = 0
      p.field = FIELD
      p.catchCd = FIELD + 0.8
      sim.emit('field', { id: p.id, x: p.x, y: p.y })
    }
    p.reach = p.field > 0 && !p.hold ? Math.min(1, p.reach + DT * 14) : 0
    if (p.reach > 0) {
      const q = sim.pucks.find((k) => !k.dead && k.fire <= 0 && k.sharp <= 0 && Math.hypot(k.x - p.x, k.y - p.y) < radius(p) + R.puck + 0.6)
      if (q && sim.serve <= 0 && o.hold !== q) {
        p.hold = q
        p.holdT = 0
        p.reach = p.field = p.whiff = 0
        if (q.by === o.id && Math.hypot(q.vx, q.vy) > 12) {
          p.stats.saves += 1
          gain(sim, p, 7)
        }
        // 接快球會被往後推
        const push = Math.min(9, Math.hypot(q.vx, q.vy) * 0.4)
        p.vx = (Math.sign(q.vx) || 0) * push
        q.vx = q.vy = 0
        sim.emit('catch', { id: p.id, x: q.x, y: q.y, k: push / 9 })
      }
    }
    if (p.hold) {
      if (p.holdT < SWEET[0] && p.holdT + DT >= SWEET[0]) sim.emit('sweet', { id: p.id, x: p.hold.x, y: p.hold.y })
      p.holdT += DT
      const q = p.hold
      const face = p.id ? -1 : 1
      const ax = len ? ix : face
      const ay = len ? iy : 0
      p.aimX = approach(p.aimX ?? face, Math.abs(ax) < 0.2 && ay ? face * 0.45 : ax * face > 0 ? ax : face * 0.6, DT * 9)
      p.aimY = approach(p.aimY ?? 0, ay, DT * 7)
      const al = Math.hypot(p.aimX, p.aimY) || 1
      const nx = p.aimX / al
      const ny = p.aimY / al
      q.x += (p.x + nx * (radius(p) + R.puck + 0.06) - q.x) * 0.4
      q.y += (clamp(p.y + ny * (radius(p) + R.puck + 0.06), -RINK.h + R.puck, RINK.h - R.puck) - q.y) * 0.4
      if (!inp.power || p.holdT > 1.4) {
        const power = Math.min(1, p.holdT / 0.7)
        const sweet = p.holdT >= SWEET[0] && p.holdT <= SWEET[1]
        const sp = sweet ? 25 : 14 + power * 7
        q.vx = nx * sp
        q.vy = ny * sp
        q.spin = clamp(p.vy * 0.5, -6, 6)
        q.by = p.id
        q.banks = 0
        q.last = sweet ? 'sharp' : ''
        q.sharp = sweet ? 1.2 : 0 // 會心射門吸不住，只能用球桿擋
        p.hold = null
        p.catchCd = 1.2
        p.stats.shots += 1
        ignite(p, q)
        sim.emit('shot', { id: p.id, x: q.x, y: q.y, k: sweet ? 1 : power * 0.8, sweet, dx: nx, dy: ny })
      }
    }
    const top = inp.to ? (p.hold ? 0 : 14) : p.hold ? 4.5 : 9.5 // 手指比按鍵走得快，球桿要跟得上
    const grip = (p.ice > 0 ? 15 : inp.to ? 240 : 85) * DT // 結冰時煞不住也轉不動
    if (p.dash <= 0) {
      p.vx = approach(p.vx, ix * top, grip)
      p.vy = approach(p.vy, iy * top, grip)
    }
    p.x += p.vx * DT
    p.y += p.vy * DT
    const r = radius(p)
    const near = 0.55
    const x = clamp(p.x, p.id ? near : -RINK.w + r, p.id ? RINK.w - r : -near)
    const y = clamp(p.y, -RINK.h + r, RINK.h - r)
    if (x !== p.x) p.vx = 0
    if (y !== p.y) p.vy = 0
    p.x = x
    p.y = y
  }

  // 觸控：球桿跟著手指走；吸住球時球桿停住，手指上下滑動改為瞄準
  function steer(p, inp) {
    if (p.hold) {
      p.grabY ??= inp.to.y
      const y = clamp((inp.to.y - p.grabY) / 1.6, -1, 1)
      return { ...inp, x: (p.id ? -1 : 1) * (1 - Math.abs(y) * 0.6), y }
    }
    const dx = inp.to.x - p.x
    const dy = inp.to.y - p.y
    const d = Math.hypot(dx, dy)
    const k = d < 0.12 ? 0 : Math.min(1, d / 0.7) / d
    return { ...inp, x: dx * k, y: dy * k }
  }

  function nearest(p) {
    let best = null
    let near = 4.5
    for (const q of sim.pucks) {
      const d = Math.hypot(q.x - p.x, q.y - p.y)
      if (!q.dead && d < near) { near = d; best = q }
    }
    return best
  }

  function ignite(p, q) {
    if (!p.fire) return
    p.fire = false
    q.fire = 2.2
    q.heat = 1
    q.sharp = 0
    const s = MAX_PUCK / (Math.hypot(q.vx, q.vy) || 1)
    q.vx *= s
    q.vy *= s
    sim.emit('fire', { id: p.id, x: q.x, y: q.y })
  }

  // 把球留在場內；被球桿壓在牆上時，改成球桿退開
  function contain(p, q) {
    const y = clamp(q.y, -RINK.h + R.puck, RINK.h - R.puck)
    const inGoal = Math.abs(q.y) < RINK.goal - R.puck * 0.4
    const x = inGoal ? q.x : clamp(q.x, -RINK.w + R.puck, RINK.w - R.puck)
    p.x += x - q.x
    p.y += y - q.y
    q.x = x
    q.y = y
  }

  // 兩支球桿在中線相撞：衝撞的一方把對手撞退，同時衝撞就拚招
  function clash() {
    const [a, b] = sim.players
    const dx = b.x - a.x
    const dy = b.y - a.y
    const d = Math.hypot(dx, dy) || 0.01
    const min = radius(a) + radius(b)
    if (d >= min) return
    const nx = dx / d
    const ny = dy / d
    const push = (min - d) / 2
    a.x -= nx * push
    a.y -= ny * push
    b.x += nx * push
    b.y += ny * push
    const da = a.dash > 0 && a.stun <= 0
    const db = b.dash > 0 && b.stun <= 0
    if (!da && !db) return
    const at = { x: a.x + nx * radius(a), y: a.y + ny * radius(a) }
    const shove = (p, dir, v, stun) => {
      p.vx = nx * dir * v
      p.vy = ny * dir * v
      p.dash = 0.12
      p.stun = stun
      if (p.hold) {
        const q = p.hold
        p.hold = null
        p.catchCd = 0.8
        q.vx = nx * dir * 6
        q.vy = (sim.rnd() - 0.5) * 14
        q.by = 1 - p.id
      }
    }
    if (da) shove(b, 1, 15, da && db ? 0.15 : 0.4)
    if (db) shove(a, -1, 15, da && db ? 0.15 : 0.4)
    sim.hitstop(da && db ? 0.14 : 0.1)
    if (da && db) sim.emit('clash', at)
    else {
      const by = da ? a : b
      by.dash = 0
      gain(sim, by, 6)
      sim.emit('check', { ...at, id: by.id })
    }
  }

  function strike(p, q) {
    const r = radius(p) + R.puck
    const dx = q.x - p.x
    const dy = q.y - p.y
    const dist = Math.hypot(dx, dy)
    if (dist >= r || p.hold === q) return
    // 對手吸住的球只能用衝撞搶下來
    const foe = sim.players[1 - p.id]
    if (foe.hold === q) {
      if (p.dash <= 0) return
      foe.hold = null
      foe.catchCd = 0.8
      sim.emit('steal', { id: p.id, x: q.x, y: q.y })
    }
    const nx = dist ? dx / dist : p.id ? -1 : 1
    const ny = dist ? dy / dist : 0
    const rel = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny
    q.x = p.x + nx * r
    q.y = p.y + ny * r
    contain(p, q)
    if (rel >= 0) return
    const before = Math.hypot(q.vx, q.vy)
    const perfect = p.dash > 0.15 - PERFECT && q.by === foe.id && before > 10
    // 火球會把沒接好的人撞退
    if (q.fire > 0 && q.by !== p.id && p.dash <= 0) {
      p.vx = -nx * 20
      p.vy = -ny * 20
      p.dash = 0.16
      p.stun = 0.45 + 0.1 * q.heat
      q.vx *= 0.8
      q.vy += (sim.rnd() - 0.5) * 8
      q.fire = Math.min(q.fire, 0.5)
      sim.hitstop(0.14)
      sim.emit('smashed', { id: p.id, x: p.x, y: p.y, heat: q.heat })
      return
    }
    q.vx -= 1.85 * rel * nx
    q.vy -= 1.85 * rel * ny
    const cap = p.dash > 0 ? speedCap() + 5 : speedCap()
    const sp = Math.hypot(q.vx, q.vy)
    // 完美回擊一定打出最高速；火球會原封不動地還回去
    const back = perfect && q.fire > 0
    q.heat = back ? Math.min(5, q.heat + 1) : 0
    const now = back ? MAX_PUCK + (q.heat - 1) * 1.6 : perfect ? cap : Math.min(sp, cap)
    if (sp > 0) { q.vx *= now / sp; q.vy *= now / sp }
    // 衝撞時按住的方向會帶動球路，完美回擊可以完全照自己瞄的方向打
    if (p.dash > 0 && (p.ix || p.iy)) {
      const face = p.id ? -1 : 1
      const tx = face * (1 - 0.45 * Math.abs(p.iy))
      const ty = p.iy * 0.85
      const tl = Math.hypot(tx, ty)
      const mix = perfect ? 1 : 0.4
      const ax = (q.vx / (now || 1)) * (1 - mix) + (tx / tl) * mix
      const ay = (q.vy / (now || 1)) * (1 - mix) + (ty / tl) * mix
      const al = Math.hypot(ax, ay)
      if (al > 0.2 && ax * nx + ay * ny > 0.05) { q.vx = (ax / al) * now; q.vy = (ay / al) * now }
    }
    // 球已經快進門才救下來
    if (q.by === foe.id && before > 11 && Math.abs(q.x) > RINK.w - 2.3 && Math.abs(q.y) < RINK.goal) {
      gain(sim, p, 10)
      sim.emit('save', { id: p.id, x: q.x, y: q.y })
    }
    if (q.sharp > 0) p.field = 0 // 會心射門會打散力場
    q.banks = 0
    q.sharp = 0
    q.last = perfect ? 'perfect' : ''
    if (q.by !== p.id) {
      sim.rally += 1
      if (q.by >= 0 && before > 11) p.stats.saves += 1
    }
    q.by = p.id
    q.fire = back ? 2.2 : 0
    p.stats.hits += 1
    p.stats.best = Math.max(p.stats.best, now)
    gain(sim, p, (perfect ? 7 : 0.4) + now * 0.045)
    ignite(p, q)
    const k = clamp((now - 5) / 20, 0, 1)
    if (perfect) {
      p.stats.perfects += 1
      sim.hitstop(0.13)
      sim.emit('perfect', { id: p.id, x: q.x, y: q.y, fire: back, heat: q.heat, angle: Math.atan2(q.vy, q.vx) })
    } else if (k > 0.35) sim.hitstop(0.02 + k * 0.07)
    sim.emit('hit', { id: p.id, speed: now, x: q.x - nx * R.puck, y: q.y - ny * R.puck, k, angle: Math.atan2(q.vy, q.vx), dash: p.dash > 0, rally: sim.rally })
  }

  function movePuck(q) {
    const held = sim.players.some((p) => p.hold === q)
    if (held) return
    q.fire -= DT
    q.sharp -= DT
    // 弧線球
    const c = Math.cos(q.spin * DT * 0.35)
    const s = Math.sin(q.spin * DT * 0.35)
    ;[q.vx, q.vy] = [q.vx * c - q.vy * s, q.vx * s + q.vy * c]
    q.spin = damp(q.spin, 1.2)
    if (q.fire <= 0) {
      q.vx = damp(q.vx, 0.16)
      q.vy = damp(q.vy, 0.16)
    }
    q.x += q.vx * DT
    q.y += q.vy * DT
    const hy = RINK.h - R.puck
    if (Math.abs(q.y) > hy) {
      q.y = Math.sign(q.y) * hy
      if (q.vy * q.y > 0) {
        q.vy *= -0.95
        q.banks += 1
        sim.emit('wall', { x: q.x, y: Math.sign(q.y) * RINK.h, k: Math.min(1, Math.abs(q.vy) / 20), side: 'y' })
      }
    }
    const hx = RINK.w - R.puck
    if (Math.abs(q.x) > hx) {
      const side = q.x > 0 ? 1 : 0
      const mouth = Math.abs(q.y) < RINK.goal - R.puck * 0.4
      const guard = sim.players[side]
      if (mouth && guard.wall > 0) {
        guard.wall -= 1
        q.x = Math.sign(q.x) * hx
        q.vx *= -1
        sim.hitstop(0.08)
        sim.emit('block', { id: side, x: Math.sign(q.x) * RINK.w, y: q.y })
      } else if (mouth) {
        if (Math.abs(q.x) > RINK.w + R.puck) goal(q, 1 - side)
      } else if (Math.abs(q.x) < RINK.w + 0.1) {
        q.x = Math.sign(q.x) * hx
        if (q.vx * q.x > 0) {
          q.vx *= -0.95
          q.banks += 1
          sim.emit('wall', { x: Math.sign(q.x) * RINK.w, y: q.y, k: Math.min(1, Math.abs(q.vx) / 20), side: 'x' })
        }
      } else {
        // 已進到球門口：碰門柱內側只會反彈，不會卡住
        q.y = clamp(q.y, -RINK.goal + R.puck, RINK.goal - R.puck)
        if (q.vy * q.y > 0) q.vy *= -0.6
        if (Math.abs(q.x) > RINK.w + R.puck) goal(q, 1 - side)
      }
    }
    for (const b of BUMPERS) {
      const dx = q.x - b.x
      const dy = q.y - b.y
      const d = Math.hypot(dx, dy) || 0.01
      const min = R.bumper + R.puck
      if (d < min) {
        const nx = dx / d
        const ny = dy / d
        q.x = b.x + nx * min
        q.y = b.y + ny * min
        const v = q.vx * nx + q.vy * ny
        if (v < 0) {
          const kick = Math.max(9, Math.hypot(q.vx, q.vy) * 1.08)
          q.vx -= 2 * v * nx
          q.vy -= 2 * v * ny
          const s2 = Math.min(kick, 22) / (Math.hypot(q.vx, q.vy) || 1)
          q.vx *= s2
          q.banks += 1
          q.vy *= s2
          sim.emit('bumper', { x: b.x, y: b.y, i: BUMPERS.indexOf(b) })
        }
      }
    }
    // 球停在兩人都搆不到或推不動的地方時輕推回場中
    if (Math.hypot(q.vx, q.vy) < 1.2) {
      q.rest += DT
      if (q.rest > 2.5) {
        q.vx += -Math.sign(Math.abs(q.x) > 0.01 ? q.x : sim.rnd() - 0.5) * 5
        q.vy += -Math.sign(q.y || sim.rnd() - 0.5) * 4
        q.rest = 0
        sim.emit('nudge', { x: q.x, y: q.y })
      }
    } else q.rest = 0
  }

  function items() {
    sim.itemIn -= DT
    if (sim.itemIn <= 0 && !sim.items.length) {
      sim.itemIn = (sim.frenzy ? 5 : 8) + sim.rnd() * 4
      const kind = ['multi', 'big', 'wall', 'ice'][Math.floor(sim.rnd() * 4)]
      sim.items.push({ id: sim.nextId++, kind, x: (sim.rnd() * 2 - 1) * 1.6, y: (sim.rnd() * 2 - 1) * 1.6, life: 9 })
      sim.emit('item', { kind })
    }
    for (const it of sim.items) {
      it.life -= DT
      const q = sim.pucks.find((k) => k.by >= 0 && Math.hypot(k.x - it.x, k.y - it.y) < R.puck + 0.65)
      if (!q || it.life <= 0) continue
      it.life = 0
      const p = sim.players[q.by]
      if (it.kind === 'multi') {
        for (const a of [-0.45, 0.45]) {
          const n = makePuck(sim.nextId++, q.x, q.y)
          const sp = Math.max(9, Math.hypot(q.vx, q.vy) * 0.85)
          const ang = Math.atan2(q.vy, q.vx) + a
          Object.assign(n, { vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, by: q.by, extra: true })
          sim.pucks.push(n)
        }
      } else if (it.kind === 'big') p.big = 9
      else if (it.kind === 'wall') p.wall = 2
      else sim.players[1 - p.id].ice = 5
      sim.emit('pickup', { id: p.id, kind: it.kind, x: it.x, y: it.y })
    }
    sim.items = sim.items.filter((i) => i.life > 0)
  }

  sim.update = (inputs) => {
    sim.players.forEach((p, i) => control(p, inputs[i], sim.players[1 - i]))
    clash()
    items()
    sim.clock += DT
    if (!sim.frenzy && sim.clock >= FRENZY_AT) {
      sim.frenzy = true
      sim.emit('frenzy')
    }
    if (sim.serve > 0) sim.serve -= DT
    else {
      for (const q of sim.pucks) {
        movePuck(q)
        if (!q.dead) for (const p of sim.players) strike(p, q)
      }
      for (let i = 0; i < sim.pucks.length; i += 1) {
        for (let j = i + 1; j < sim.pucks.length; j += 1) {
          const a = sim.pucks[i]
          const b = sim.pucks[j]
          const dx = b.x - a.x
          const dy = b.y - a.y
          const d = Math.hypot(dx, dy)
          if (!d || d > R.puck * 2) continue
          const nx = dx / d
          const ny = dy / d
          const v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny
          if (v < 0) { a.vx += v * nx; a.vy += v * ny; b.vx -= v * nx; b.vy -= v * ny }
        }
      }
    }
    sim.pucks = sim.pucks.filter((q) => !q.dead)
    if (!sim.pucks.length && sim.phase === 'fight') serve(-1)
  }
  return sim
}

export function createBot(id, { rnd = Math.random, level = 0.6 } = {}) {
  let t = 0
  let err = 0
  let act = 0
  let aim = 0.6
  let steer = 0
  let bank = 0
  return (sim) => {
    const o = noInput()
    const p = sim.players[id]
    const side = id ? 1 : -1
    t -= 1
    act -= 1
    if (t <= 0) { t = 18; err = (rnd() - 0.5) * (1.6 - level) * 1.5 }
    const q = [...sim.pucks].sort((a, b) => b.x * side - a.x * side)[0]
    if (!q) return o
    const mine = q.x * side > 0.3
    const incoming = q.vx * side > 3
    let tx = side * 6.8
    let ty = clamp(q.y * 0.6 + err, -2, 2)
    if (p.hold) {
      const other = sim.players[1 - id]
      o.x = -side
      o.y = p.holdT > 0.25 ? (other.y > 0 ? -0.55 : 0.55) * (Math.abs(p.y) < 3 ? 1 : Math.sign(-p.y)) : 0
      o.power = p.holdT < aim
      return o
    }
    // 對手瞄準時，站到箭頭指的路線上
    const foe = sim.players[1 - id]
    if (foe.hold === q) {
      tx = side * 7.4
      let y = foe.y + ((foe.aimY ?? 0) / Math.max(0.25, Math.abs(foe.aimX ?? 1))) * Math.abs(tx - foe.x)
      const top = RINK.h - R.puck
      if (Math.abs(y) > top) y = Math.sign(y) * (2 * top) - y
      ty = clamp(y + err * 0.7, -2.2, 2.2)
    } else if (mine && incoming) {
      ty = q.y + q.vy * 0.12 + err
      tx = Math.min(8, Math.max(q.x * side + 1, 5.5)) * side
      if (act <= 0 && rnd() < 0.02 * level) act = 40
      const near = Math.hypot(p.x - q.x, p.y - q.y)
      if (act <= 0 && near < 2.6 && rnd() < 0.09 * level) { o.attackPress = true; tx = q.x; ty = q.y }
    } else if (mine) {
      // 繞到球後方再推
      const behind = (p.x - q.x) * side > 0.4
      tx = behind ? q.x - side * 0.2 : q.x + side * 1.8
      ty = behind ? q.y + err * 0.3 : q.y + (Math.abs(p.y - q.y) < 1.2 ? 1.4 * Math.sign(p.y - q.y || 1) : 0)
      if (behind && Math.hypot(p.x - q.x, p.y - q.y) < 2.6 && rnd() < 0.05 + level * 0.06) { o.attackPress = true; steer = 14; bank = rnd() < 0.5 ? (sim.players[1 - id].y > 0 ? -1 : 1) : 0 }
      if (p.gauge >= 100 && rnd() < 0.05) o.attackPress = o.powerPress = true
    }
    // 球快到面前才張開力場
    const d = Math.hypot(p.x - q.x, p.y - q.y)
    if (act > 0 && mine && d < 2.6 + Math.abs(q.vx) * 0.05) {
      act = 0
      o.power = o.powerPress = true
      aim = 0.42 + rnd() * (0.75 - level * 0.4)
    }
    const dx = tx - p.x
    const dy = ty - p.y
    if (Math.abs(dx) > 0.25) o.x = Math.sign(dx)
    if (Math.abs(dy) > 0.25) o.y = Math.sign(dy)
    // 衝撞途中改按想打的方向
    steer -= 1
    if (steer > 0) { o.x = -side; if (steer < 8) o.y = bank }
    return o
  }
}
