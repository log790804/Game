// 坦克大戰的規則。純 JavaScript、不碰畫面，固定每步 1/120 秒，
// 所以速度與力道不受螢幕更新率影響，也能直接用 node 測試。
import { BUFFER, chord, clamp, createCore, DT, gain as addGauge } from '../../shared/arcade/core.js'
import { COLS, FIELD_H, FIELD_W, MAPS, parseMap, ROWS, TILE } from './maps.js'

export const RULES = {
  seconds: 120,
  frenzyAt: 45,
  hearts: 4,
  baseHp: 100,
  killBaseDamage: 10,
  respawn: 2.2,
  lastStand: 30 // 基地第一次掉到這個耐久以下時會反擊
}
export const TANK_R = 19
export const SPEED = 176
const ACCEL = 1500
const ICE_ACCEL = 240
const DASH_SPEED = 580
export const DASH_TIME = 0.2
export const DASH_CD = 1.5
const FIRE_CD = 0.4
export const CHARGE_TIME = 0.7
const CHARGE_DELAY = 0.16
export const PERFECT = 0.17 // 蓄滿後這段時間內放開就是完美重砲
const AIM_HOLD = 0.08 // 放開斜向時兩個鍵不會同時鬆開，這段時間內砲口維持斜向
const STAND_R = 270
const BASE_R = 23
const BARREL_R = 17

// hp：對坦克的傷害；base：對基地的傷害
export const SHOTS = {
  shell: { speed: 520, range: 620, r: 6, hp: 1, base: 3, brick: 1, bounce: 1, push: 170 },
  charged: { speed: 800, range: 960, r: 11, hp: 2, base: 8, brick: 4, bounce: 1, push: 430 },
  pierce: { speed: 960, range: 1000, r: 9, hp: 2, base: 6, brick: 9, bounce: 0, push: 260 },
  homing: { speed: 330, range: 900, r: 8, hp: 1, base: 5, brick: 2, bounce: 0, push: 240 }
}
export const WEAPONS = { triple: 4, pierce: 3, homing: 3, mine: 3 }

const hypot = Math.hypot
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b))

// 每場換一張地圖，不連續重複
let lastMap = -1
function nextMap(rnd) {
  let m = Math.floor(rnd() * MAPS.length)
  if (m === lastMap) m = (m + 1) % MAPS.length
  lastMap = m
  return m
}

export function createSim({ seed = 1, map } = {}) {
  const sim = createCore({ seed, seconds: RULES.seconds })
  const { rnd, emit, hitstop } = sim
  const level = parseMap(map ?? nextMap(rnd))
  const grid = level.cells
  const brick = grid.map((c) => (c === '#' ? 2 : 0))
  Object.assign(sim, {
    level, grid, brick,
    frenzy: false,
    sudden: false,
    suddenLeft: 30,
    tanks: [], shots: [], mines: [], crates: [], meteors: [],
    barrels: level.barrels.map((b) => ({ ...b, id: sim.nextId++, fuse: -1 })),
    bases: level.bases.map((b, id) => ({ ...b, id, hp: RULES.baseHp, guard: 0, stood: false })),
    dropIn: 7
  })
  let lastDrop = -1

  const gain = (t, n) => addGauge(sim, t, n)
  const idx = (c, r) => r * COLS + c
  const cellAt = (c, r) => (c < 0 || r < 0 || c >= COLS || r >= ROWS ? 'S' : grid[idx(c, r)])
  const cellXY = (x, y) => cellAt(Math.floor(x / TILE), Math.floor(y / TILE))
  const wall = (ch) => ch === '#' || ch === 'S'
  const blocksTank = (ch) => ch === '#' || ch === 'S' || ch === '~'

  function makeTank(id) {
    const s = level.spawns[id][0]
    return {
      id, x: s.x, y: s.y, vx: 0, vy: 0,
      dir: id === 0 ? 0 : Math.PI,
      hearts: RULES.hearts, alive: true, dead: 0, safe: 0, stun: 0,
      cd: 0, charge: 0, charging: false, holdT: 0, recoil: 0,
      dash: 0, dashCd: 0, dashX: 0, dashY: 0, rammed: false,
      weapon: '', ammo: 0, shield: 0, gauge: 0, hidden: false, reveal: 0,
      fireBuf: 0, dashBuf: 0, moving: false, full: 0, aimT: 0, spawn: 0, ultT: 0,
      stats: { kills: 0, dealt: 0, base: 0, deflects: 0, rams: 0, crates: 0, supers: 0, perfects: 0 }
    }
  }
  sim.tanks = [makeTank(0), makeTank(1)]

  function hitBrick(c, r, power, from) {
    const i = idx(c, r)
    if (cellAt(c, r) !== '#') return
    brick[i] -= power
    const gone = brick[i] <= 0
    if (gone) grid[i] = '.'
    emit('brick', { c, r, x: (c + 0.5) * TILE, y: (r + 0.5) * TILE, gone, ang: from })
  }

  function hurtBase(id, amount, by, x, y) {
    const b = sim.bases[id]
    if (sim.phase !== 'fight' || b.hp <= 0 || b.guard > 0) return
    const n = Math.round(amount * (sim.frenzy ? 1.5 : 1))
    b.hp = Math.max(0, b.hp - n)
    if (by >= 0 && by !== id) {
      sim.tanks[by].stats.base += n
      gain(sim.tanks[by], 2)
    }
    emit('baseHit', { id, n, x: x ?? b.x, y: y ?? b.y, hp: b.hp })
    if (b.hp <= 0 || sim.sudden) finish(1 - id, b)
    else if (!b.stood && b.hp <= RULES.lastStand) lastStand(b)
  }

  // 背水一戰：每座基地一次。震開附近的敵人與砲彈，並把必殺技交給守方，讓落後的人有機會翻盤
  function lastStand(b) {
    b.stood = true
    b.guard = 1.5
    const me = sim.tanks[b.id]
    const foe = sim.tanks[1 - b.id]
    if (me.alive) me.shield = Math.max(me.shield, 6)
    gain(me, 100)
    for (const s of sim.shots) if (s.owner !== b.id && hypot(s.x - b.x, s.y - b.y) < STAND_R) s.gone = true
    const d = hypot(foe.x - b.x, foe.y - b.y)
    if (foe.alive && d < STAND_R) {
      const a = Math.atan2(foe.y - b.y, foe.x - b.x)
      foe.vx = Math.cos(a) * 640
      foe.vy = Math.sin(a) * 640
      foe.stun = Math.max(foe.stun, 0.55)
      foe.dash = 0
    }
    hitstop(0.22)
    emit('lastStand', { id: b.id, x: b.x, y: b.y, r: STAND_R })
  }

  function finish(winner, base) {
    if (sim.phase === 'over') return
    if (base) {
      base.hp = 0
      emit('baseDown', { id: base.id, x: base.x, y: base.y })
    }
    hitstop(0.14)
    sim.finish(winner)
  }

  function knock(t, ang, v) {
    t.vx += Math.cos(ang) * v
    t.vy += Math.sin(ang) * v
  }

  // 回傳 false 代表沒有造成傷害（無敵或護盾）
  function hurt(t, hp, by, ang, push, kind) {
    if (!t.alive || t.safe > 0 || sim.phase === 'over') return false
    knock(t, ang, push)
    t.reveal = 1
    if (t.shield > 0) {
      t.shield = 0
      emit('shieldBreak', { id: t.id, x: t.x, y: t.y })
      hitstop(0.05)
      return false
    }
    t.hearts -= hp
    t.charge = 0
    t.charging = false
    gain(t, 5 * hp)
    const foe = by >= 0 && by !== t.id ? sim.tanks[by] : null
    if (foe) {
      foe.stats.dealt += hp
      gain(foe, 4 * hp)
    }
    const kill = t.hearts <= 0
    hitstop(kill ? 0.16 : 0.045 + hp * 0.025)
    emit('hit', { id: t.id, by, hp, ang, kind, kill, x: t.x, y: t.y })
    if (kill) {
      t.alive = false
      t.dead = RULES.respawn
      t.spawn = farSpawn(t)
      t.stun = 0
      t.dash = 0
      t.weapon = ''
      t.ammo = 0
      // 擊毀一律算在對手頭上，自爆也會付出代價
      sim.tanks[1 - t.id].stats.kills += 1
      emit('kill', { id: t.id, by: 1 - t.id, x: t.x, y: t.y, self: !foe, ang })
      hurtBase(t.id, RULES.killBaseDamage, 1 - t.id)
    }
    return true
  }

  function explode(x, y, r, hp, by, kind, baseDmg = 0) {
    emit('boom', { x, y, r, kind, by })
    for (const t of sim.tanks) {
      const d = hypot(t.x - x, t.y - y)
      if (d < r + TANK_R * 0.6) hurt(t, hp, by, Math.atan2(t.y - y, t.x - x), 380 * (1.2 - d / (r + TANK_R)), kind)
    }
    const c0 = Math.floor((x - r) / TILE)
    const c1 = Math.floor((x + r) / TILE)
    const r0 = Math.floor((y - r) / TILE)
    const r1 = Math.floor((y + r) / TILE)
    for (let rr = r0; rr <= r1; rr += 1) {
      for (let c = c0; c <= c1; c += 1) {
        const px = clamp(x, c * TILE, (c + 1) * TILE)
        const py = clamp(y, rr * TILE, (rr + 1) * TILE)
        if (hypot(px - x, py - y) < r * 0.8) hitBrick(c, rr, 2, Math.atan2((rr + 0.5) * TILE - y, (c + 0.5) * TILE - x))
      }
    }
    for (const b of sim.barrels) if (b.fuse < 0 && hypot(b.x - x, b.y - y) < r + BARREL_R) b.fuse = 0.13
    for (const m of sim.mines) if (hypot(m.x - x, m.y - y) < r + 8) m.fuse = Math.min(m.fuse, 0.1)
    if (baseDmg) {
      for (const b of sim.bases) if (b.id !== by && hypot(b.x - x, b.y - y) < r + BASE_R) hurtBase(b.id, baseDmg, by)
    }
  }

  function shoot(t, kind, ang, off = 0, perfect = false) {
    const s = SHOTS[kind]
    const v = s.speed * (perfect ? 1.25 : 1)
    const reach = TANK_R + 9
    const x = t.x + Math.cos(ang) * reach - Math.sin(ang) * off
    const y = t.y + Math.sin(ang) * reach + Math.cos(ang) * off
    sim.shots.push({ id: sim.nextId++, kind, owner: t.id, x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, r: s.r, range: s.range, bounce: s.bounce, bonus: perfect ? 1 : 0, rally: 0 })
  }

  function fire(t) {
    t.cd = FIRE_CD
    t.recoil = 1
    t.reveal = 0.8
    if (t.safe > 0) t.safe = Math.min(t.safe, 0.15)
    const w = t.weapon
    if (w === 'mine') {
      sim.mines.push({ id: sim.nextId++, owner: t.id, x: t.x - Math.cos(t.dir) * 14, y: t.y - Math.sin(t.dir) * 14, arm: 0.55, fuse: Infinity })
      emit('layMine', { id: t.id, x: t.x, y: t.y })
    } else {
      if (w === 'triple') [-0.22, 0, 0.22].forEach((a) => shoot(t, 'shell', t.dir + a))
      else shoot(t, w === 'pierce' || w === 'homing' ? w : 'shell', t.dir)
      knock(t, t.dir + Math.PI, 55)
      emit('fire', { id: t.id, kind: w || 'shell', x: t.x + Math.cos(t.dir) * 32, y: t.y + Math.sin(t.dir) * 32, ang: t.dir })
    }
    if (w) {
      t.ammo -= 1
      if (t.ammo <= 0) t.weapon = ''
    }
  }

  function fireCharged(t) {
    t.cd = FIRE_CD
    t.recoil = 1.6
    t.reveal = 1
    const perfect = t.full <= PERFECT
    if (perfect) t.stats.perfects += 1
    shoot(t, 'charged', t.dir, 0, perfect)
    knock(t, t.dir + Math.PI, perfect ? 120 : 230)
    emit('fire', { id: t.id, kind: 'charged', perfect, x: t.x + Math.cos(t.dir) * 34, y: t.y + Math.sin(t.dir) * 34, ang: t.dir })
  }

  function superMove(t) {
    t.gauge = 0
    t.dash = 0
    t.fireBuf = 0
    t.dashBuf = 0
    t.stats.supers += 1
    t.safe = Math.max(t.safe, 0.6)
    t.charge = 0
    t.charging = false
    const foe = sim.tanks[1 - t.id]
    for (let i = 0; i < 9; i += 1) sim.meteors.push({ id: sim.nextId++, owner: t.id, wait: 0.35 + i * 0.2, fall: 0.85, x: 0, y: 0, n: i, foe: foe.id })
    hitstop(0.3)
    emit('super', { id: t.id, x: t.x, y: t.y })
  }

  function collideWorld(t) {
    let nx = 0
    let ny = 0
    const push = (dx, dy, d, min) => {
      const k = (min - d) / (d || 1)
      t.x += dx * k
      t.y += dy * k
      nx += dx / (d || 1)
      ny += dy / (d || 1)
    }
    if (t.x < TANK_R) { nx += 1; t.x = TANK_R }
    if (t.x > FIELD_W - TANK_R) { nx -= 1; t.x = FIELD_W - TANK_R }
    if (t.y < TANK_R) { ny += 1; t.y = TANK_R }
    if (t.y > FIELD_H - TANK_R) { ny -= 1; t.y = FIELD_H - TANK_R }
    const c0 = Math.floor(t.x / TILE)
    const r0 = Math.floor(t.y / TILE)
    // 先處理正對的格子，再處理斜角，沿牆滑行才不會被接縫卡住
    for (const [dc, dr] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const c = c0 + dc
      const r = r0 + dr
      if (c < 0 || r < 0 || c >= COLS || r >= ROWS || !blocksTank(cellAt(c, r))) continue
      const px = clamp(t.x, c * TILE, (c + 1) * TILE)
      const py = clamp(t.y, r * TILE, (r + 1) * TILE)
      const d = hypot(t.x - px, t.y - py)
      if (d >= TANK_R) continue
      if (t.dash > 0 && cellAt(c, r) === '#') {
        hitBrick(c, r, 2, t.dir)
        t.dashX *= 0.72
        t.dashY *= 0.72
        emit('smash', { id: t.id, x: px, y: py })
        continue
      }
      if (d > 0) push(t.x - px, t.y - py, d, TANK_R)
      else {
        // 圓心被推進牆裡時，從最近的一邊推出來
        const cx = (c + 0.5) * TILE
        const cy = (r + 0.5) * TILE
        if (Math.abs(t.x - cx) > Math.abs(t.y - cy)) { t.x = cx + Math.sign(t.x - cx || 1) * (TILE / 2 + TANK_R); nx += Math.sign(t.x - cx) }
        else { t.y = cy + Math.sign(t.y - cy || 1) * (TILE / 2 + TANK_R); ny += Math.sign(t.y - cy) }
      }
    }
    for (const b of sim.bases) {
      const d = hypot(t.x - b.x, t.y - b.y)
      if (d < TANK_R + BASE_R) push(t.x - b.x, t.y - b.y, d, TANK_R + BASE_R)
    }
    for (const b of sim.barrels) {
      const d = hypot(t.x - b.x, t.y - b.y)
      if (d < TANK_R + BARREL_R) {
        if (t.dash > 0 && b.fuse < 0) b.fuse = 0.25
        push(t.x - b.x, t.y - b.y, d, TANK_R + BARREL_R)
      }
    }
    const n = hypot(nx, ny)
    if (!n) return
    nx /= n
    ny /= n
    const into = -(t.vx * nx + t.vy * ny)
    if (into > 0) {
      if (into > 330 && t.dash <= 0) {
        t.stun = Math.max(t.stun, 0.3)
        emit('slam', { id: t.id, x: t.x, y: t.y, k: Math.min(1, into / 600) })
      }
      t.vx += nx * into
      t.vy += ny * into
    }
  }

  // 只按一個方向卻被牆角擋住時，自動往最近的通道靠過去
  function laneAssist(t, ix, iy) {
    if ((ix !== 0) === (iy !== 0)) return
    const c = Math.floor(t.x / TILE)
    const r = Math.floor(t.y / TILE)
    const along = ix !== 0
    const s = along ? Math.sign(ix) : Math.sign(iy)
    const pos = along ? t.y : t.x
    const free = (lane) => {
      const cc = along ? c : lane
      const rr = along ? lane : r
      return !blocksTank(cellAt(cc, rr)) && !blocksTank(cellAt(along ? c + s : lane, along ? lane : r + s))
    }
    const own = along ? r : c
    const side = pos > (own + 0.5) * TILE ? 1 : -1
    let lane = null
    if (free(own)) lane = own
    else if (free(own + side) && Math.abs((own + side + 0.5) * TILE - pos) < TILE * 0.85) lane = own + side
    if (lane === null) return
    const gap = (lane + 0.5) * TILE - pos
    // 前方兩側都空曠時不需要校正
    const ahead = (l) => blocksTank(cellAt(along ? c + s : l, along ? l : r + s))
    if (lane === own && !ahead(own - 1) && !ahead(own + 1)) return
    if (Math.abs(gap) < TILE / 2 - TANK_R - 1) return
    const mv = clamp(gap, -SPEED * DT, SPEED * DT)
    if (along) t.y += mv
    else t.x += mv
  }

  function stepTank(t, inp) {
    t.cd -= DT
    t.dashCd -= DT
    t.recoil = Math.max(0, t.recoil - DT * 6)
    t.reveal = Math.max(0, t.reveal - DT)
    if (!t.alive) {
      t.dead -= DT
      pickSpawn(t, inp)
      if (t.dead <= 0) respawn(t)
      return
    }
    t.safe = Math.max(0, t.safe - DT)
    if (t.shield > 0) t.shield = Math.max(0, t.shield - DT)
    gain(t, DT * 0.8)

    const stunned = t.stun > 0
    if (stunned) t.stun -= DT
    let ix = stunned ? 0 : clamp(inp.x || 0, -1, 1)
    let iy = stunned ? 0 : clamp(-(inp.y || 0), -1, 1) // 輸入的 y 以上為正
    const m = hypot(ix, iy)
    if (m > 1) { ix /= m; iy /= m }
    t.moving = m > 0.15

    // 必殺技：能量滿時同時按開火與衝刺。先按到的那個鍵已經出招也沒關係，會直接取消成必殺技
    t.ultT = chord(t, inp) ? BUFFER : Math.max(0, t.ultT - DT)
    if (!stunned && t.gauge >= 100 && t.ultT > 0) {
      t.ultT = 0
      superMove(t)
      return
    }

    // 蓄力時鎖住砲口，可以邊平移邊瞄準
    if (t.moving && !t.charging && t.dash <= 0) aim(t, Math.round(Math.atan2(iy, ix) / (Math.PI / 4)))
    else t.aimT = 0

    if (!stunned && t.dashBuf > 0 && t.dashCd <= 0) {
      t.dashBuf = 0
      const a = t.moving ? Math.atan2(iy, ix) : t.dir
      t.dash = DASH_TIME
      t.dashCd = DASH_CD
      t.dashX = Math.cos(a) * DASH_SPEED
      t.dashY = Math.sin(a) * DASH_SPEED
      t.rammed = false
      t.reveal = 0.5
      emit('dash', { id: t.id, x: t.x, y: t.y, ang: a })
    }

    if (!stunned && t.dash <= 0) {
      if (t.fireBuf > 0 && t.cd <= 0) {
        t.fireBuf = 0
        fire(t)
      }
      if (inp.attack) {
        t.holdT += DT
        if (t.holdT > CHARGE_DELAY) {
          if (!t.charging) emit('charge', { id: t.id })
          t.charging = true
          const before = t.charge
          t.charge = Math.min(1, t.charge + DT / (CHARGE_TIME - CHARGE_DELAY))
          if (t.charge >= 1) {
            t.full = before < 1 ? 0 : t.full + DT
            if (before < 1) emit('charged', { id: t.id, x: t.x, y: t.y })
          }
        }
      } else {
        if (t.charge >= 1) fireCharged(t)
        t.holdT = 0
        t.charge = 0
        t.charging = false
      }
    } else if (!inp.attack || stunned) {
      t.holdT = 0
      t.charge = 0
      t.charging = false
    }

    if (t.dash > 0) {
      t.dash -= DT
      t.vx = t.dashX
      t.vy = t.dashY
      if (t.dash <= 0) { t.vx *= 0.4; t.vy *= 0.4 }
    } else {
      const top = SPEED * (t.charging ? 0.62 : 1)
      const ice = cellXY(t.x, t.y) === '_'
      const speed = hypot(t.vx, t.vy)
      // 被擊退時先滑一小段，操作才慢慢接手，打擊才有重量
      const acc = (ice ? ICE_ACCEL : ACCEL) * (speed > SPEED * 1.25 ? 0.55 : 1) * DT
      const dx = ix * top - t.vx
      const dy = iy * top - t.vy
      const d = hypot(dx, dy)
      const k = d > acc ? acc / d : 1
      t.vx += dx * k
      t.vy += dy * k
      if (t.moving) laneAssist(t, ix, iy)
    }
    // 一步最多移動 5px，遠小於坦克半徑，不會穿牆
    t.x += t.vx * DT
    t.y += t.vy * DT
    collideWorld(t)
    t.hidden = cellXY(t.x, t.y) === '*' && t.reveal <= 0
  }

  // 從斜向放開成單一方向時稍等一下，手指沒有同時離開按鍵也能保住斜向瞄準
  function aim(t, step) {
    const now = Math.round(t.dir / (Math.PI / 4))
    const turn = Math.abs(step - now) % 8
    if (now % 2 !== 0 && (turn === 1 || turn === 7) && t.aimT < AIM_HOLD) { t.aimT += DT; return }
    t.aimT = 0
    t.dir = step * (Math.PI / 4)
  }

  function farSpawn(t) {
    const foe = sim.tanks[1 - t.id]
    const [a, b] = level.spawns[t.id]
    return hypot(a.x - foe.x, a.y - foe.y) >= hypot(b.x - foe.x, b.y - foe.y) ? 0 : 1
  }

  // 等待重生時按上下選擇重生點，對手也看得到，可以互相猜
  function pickSpawn(t, inp) {
    if (Math.abs(inp.y || 0) < 0.4) return
    const [a, b] = level.spawns[t.id]
    t.spawn = (inp.y > 0) === (a.y < b.y) ? 0 : 1
  }

  function respawn(t) {
    const s = level.spawns[t.id][t.spawn]
    Object.assign(t, { x: s.x, y: s.y, vx: 0, vy: 0, dir: t.id === 0 ? 0 : Math.PI, hearts: RULES.hearts, alive: true, safe: 1.6, stun: 0, dash: 0, dashCd: 0, cd: 0, charge: 0, charging: false, holdT: 0, shield: 0, fireBuf: 0, dashBuf: 0, reveal: 0 })
    emit('respawn', { id: t.id, x: t.x, y: t.y })
  }

  function tankContact() {
    const [a, b] = sim.tanks
    if (!a.alive || !b.alive) return
    let dx = b.x - a.x
    let dy = b.y - a.y
    let d = hypot(dx, dy)
    if (d >= TANK_R * 2) return
    if (d < 0.01) { dx = 1; dy = 0; d = 1 }
    dx /= d
    dy /= d
    const lap = (TANK_R * 2 - d) / 2
    a.x -= dx * lap; a.y -= dy * lap
    b.x += dx * lap; b.y += dy * lap
    const ang = Math.atan2(dy, dx)
    const x = (a.x + b.x) / 2
    const y = (a.y + b.y) / 2
    if (a.dash > 0 && b.dash > 0) {
      a.dash = 0; b.dash = 0
      a.vx = -dx * 460; a.vy = -dy * 460
      b.vx = dx * 460; b.vy = dy * 460
      a.stun = 0.18; b.stun = 0.18
      hitstop(0.14)
      gain(a, 6); gain(b, 6)
      emit('clash', { x, y })
    } else {
      for (const [t, o, g] of [[a, b, ang], [b, a, ang + Math.PI]]) {
        // 只有朝著對手衝才算撞擊
        if (t.dash <= 0 || t.rammed || t.dashX * Math.cos(g) + t.dashY * Math.sin(g) < DASH_SPEED * 0.3) continue
        t.rammed = true
        t.dash = 0
        t.vx *= -0.2
        t.vy *= -0.2
        t.stats.rams += 1
        emit('ram', { id: t.id, x, y, ang: g })
        if (hurt(o, 1, t.id, g, 520, 'ram')) o.stun = Math.max(o.stun, 0.42)
      }
    }
    collideWorld(a)
    collideWorld(b)
  }

  function endShot(s, why) {
    s.gone = true
    emit('shotEnd', { x: s.x, y: s.y, kind: s.kind, why, ang: Math.atan2(s.vy, s.vx), owner: s.owner })
  }

  function stepShot(s) {
    const def = SHOTS[s.kind]
    if (s.kind === 'homing') {
      const foe = sim.tanks[1 - s.owner]
      if (foe.alive && foe.safe <= 0) {
        const a = Math.atan2(s.vy, s.vx)
        const want = Math.atan2(foe.y - s.y, foe.x - s.x)
        const n = a + clamp(angDiff(want, a), -2.7 * DT, 2.7 * DT)
        const v = hypot(s.vx, s.vy)
        s.vx = Math.cos(n) * v
        s.vy = Math.sin(n) * v
      }
    }
    const ox = s.x
    const oy = s.y
    s.x += s.vx * DT
    s.y += s.vy * DT
    s.range -= hypot(s.vx, s.vy) * DT
    if (s.range <= 0) return endShot(s, 'fade')
    const ang = Math.atan2(s.vy, s.vx)
    const c = Math.floor(s.x / TILE)
    const r = Math.floor(s.y / TILE)
    const ch = cellAt(c, r)
    const outside = s.x < 0 || s.y < 0 || s.x > FIELD_W || s.y > FIELD_H
    if (wall(ch) && !(s.kind === 'pierce' && !outside)) {
      if (ch === '#') {
        const left = brick[idx(c, r)]
        hitBrick(c, r, def.brick, ang)
        // 蓄力彈打穿磚牆後威力會遞減，最多穿兩面
        if (s.kind === 'charged' && (s.bricks = (s.bricks ?? 0) + 1) <= 2 && left <= def.brick) return undefined
        return endShot(s, 'brick')
      }
      if (s.bounce > 0) {
        s.bounce -= 1
        const hitX = wall(cellXY(s.x, oy))
        const hitY = wall(cellXY(ox, s.y))
        s.x = ox
        s.y = oy
        if (hitX || !hitY) s.vx = -s.vx
        if (hitY || !hitX) s.vy = -s.vy
        s.range = Math.max(s.range, 180)
        emit('bounce', { x: s.x, y: s.y, ang: Math.atan2(s.vy, s.vx) })
        return undefined
      }
      return endShot(s, 'steel')
    }
    if (s.kind === 'pierce' && ch === '#') hitBrick(c, r, def.brick, ang)

    for (const b of sim.barrels) {
      if (b.fuse < 0 && hypot(b.x - s.x, b.y - s.y) < BARREL_R + s.r) {
        b.fuse = 0.05
        b.by = s.owner
        if (s.kind !== 'pierce') return endShot(s, 'barrel')
      }
    }
    for (const m of sim.mines) if (m.fuse === Infinity && hypot(m.x - s.x, m.y - s.y) < 9 + s.r) m.fuse = 0
    for (const b of sim.bases) {
      if (hypot(b.x - s.x, b.y - s.y) < BASE_R + s.r) {
        if (b.id !== s.owner) hurtBase(b.id, def.base + s.bonus * 2, s.owner, s.x, s.y)
        return endShot(s, 'base')
      }
    }
    for (const t of sim.tanks) {
      if (t.id === s.owner || !t.alive) continue
      const d = hypot(t.x - s.x, t.y - s.y)
      if (t.dash > 0 && d < TANK_R + s.r + 12) {
        // 衝刺反彈：飛回對手身上，更快也更痛
        const foe = sim.tanks[s.owner]
        const v = Math.min(980, hypot(s.vx, s.vy) * 1.35)
        const back = foe.alive ? Math.atan2(foe.y - s.y, foe.x - s.x) : ang + Math.PI
        s.vx = Math.cos(back) * v
        s.vy = Math.sin(back) * v
        s.owner = t.id
        s.range = 760
        s.bonus = Math.min(2, s.bonus + 1)
        s.rally += 1
        s.bounce = 0
        t.stats.deflects += 1
        gain(t, 5)
        t.dashCd = Math.min(t.dashCd, 0.5)
        hitstop(0.09)
        emit('deflect', { id: t.id, x: s.x, y: s.y, ang: back, n: s.rally })
        return undefined
      }
      if (d < TANK_R + s.r) {
        if (t.safe > 0) {
          emit('blocked', { x: s.x, y: s.y })
          return endShot(s, 'safe')
        }
        hurt(t, def.hp + s.bonus, s.owner, ang, def.push, s.kind)
        return endShot(s, 'tank')
      }
    }
    return undefined
  }

  function shotClash() {
    const list = sim.shots
    for (let i = 0; i < list.length; i += 1) {
      for (let j = i + 1; j < list.length; j += 1) {
        const a = list[i]
        const b = list[j]
        if (a.gone || b.gone || a.owner === b.owner || hypot(a.x - b.x, a.y - b.y) > a.r + b.r + 6) continue
        const heavy = (s) => s.kind === 'charged' || s.kind === 'pierce' || s.bonus > 0
        emit('shotClash', { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
        const ha = heavy(a)
        const hb = heavy(b)
        if (!ha || hb) a.gone = true
        if (!hb || ha) b.gone = true
      }
    }
  }

  function dropCrate() {
    const free = level.drops.map((d, i) => i).filter((i) => i !== lastDrop && !sim.crates.some((c) => c.spot === i))
    if (!free.length) return
    const spot = free[Math.floor(rnd() * free.length)]
    lastDrop = spot
    const pool = ['triple', 'pierce', 'homing', 'mine', 'shield']
    // 有基地受傷才會出現維修包，落後的一方有機會追回來
    if (Math.min(...sim.bases.map((b) => b.hp)) < 70) pool.push('repair', 'repair')
    const kind = pool[Math.floor(rnd() * pool.length)]
    const p = level.drops[spot]
    sim.crates.push({ id: sim.nextId++, spot, kind, x: p.x, y: p.y, fall: 2, ttl: 16 })
    emit('drop', { x: p.x, y: p.y, kind })
  }

  function take(t, c) {
    t.stats.crates += 1
    gain(t, 6)
    if (c.kind === 'shield') t.shield = 12
    else if (c.kind === 'repair') {
      const b = sim.bases[t.id]
      const was = b.hp
      b.hp = Math.min(RULES.baseHp, b.hp + 15)
      t.hearts = RULES.hearts
      // 基地周圍的磚牆一起修好，但不會把坦克封在牆裡
      for (let dr = -1; dr <= 1; dr += 1) {
        for (let dc = -1; dc <= 1; dc += 1) {
          const cc = b.c + dc
          const rr = b.r + dr
          if (cc < 0 || cc >= COLS || (!dr && (!dc || cc === (t.id ? COLS - 1 : 0)))) continue
          const i = idx(cc, rr)
          const busy = sim.tanks.some((k) => k.alive && Math.abs(k.x - (cc + 0.5) * TILE) < TILE / 2 + TANK_R && Math.abs(k.y - (rr + 0.5) * TILE) < TILE / 2 + TANK_R)
          if (!busy && (grid[i] === '.' || grid[i] === '#')) { grid[i] = '#'; brick[i] = 2 }
        }
      }
      emit('repair', { id: t.id, x: b.x, y: b.y, n: b.hp - was })
    } else {
      t.weapon = c.kind
      t.ammo = WEAPONS[c.kind]
    }
    emit('take', { id: t.id, kind: c.kind, x: c.x, y: c.y })
  }

  sim.moving = () => [...sim.tanks, ...sim.shots]

  sim.timeUp = () => {
    const [a, b] = sim.bases
    if (a.hp !== b.hp) finish(a.hp > b.hp ? 0 : 1)
    else { sim.sudden = true; emit('sudden') }
  }

  sim.update = (inputs) => {
    sim.tanks.forEach((t, i) => {
      t.fireBuf = inputs[i].attackPress ? BUFFER : Math.max(0, t.fireBuf - DT)
      t.dashBuf = inputs[i].powerPress ? BUFFER : Math.max(0, t.dashBuf - DT)
      stepTank(t, inputs[i])
    })
    advance()
    if (sim.phase !== 'fight') return
    sim.dropIn -= DT
    if (sim.dropIn <= 0) {
      sim.dropIn = sim.frenzy ? 6 : 10
      dropCrate()
    }
    if (sim.sudden) {
      // 驟死戰最多 30 秒，仍僵持就比對坦克造成的傷害，保證分得出結果
      sim.suddenLeft -= DT
      if (sim.suddenLeft <= 0) {
        const [a, b] = sim.tanks.map((t) => t.stats.dealt)
        finish(a === b ? -1 : a > b ? 0 : 1)
      }
    }
    if (!sim.frenzy && sim.left <= RULES.frenzyAt) { sim.frenzy = true; emit('frenzy') }
  }

  // 分出勝負後，場上的砲彈和爆炸仍會演完
  sim.after = () => {
    sim.tanks.forEach((t) => stepTank(t, { x: 0, y: 0 }))
    advance()
  }

  function advance() {
    const over = sim.phase === 'over'
    tankContact()
    for (const b of sim.bases) b.guard = Math.max(0, b.guard - DT)

    for (const s of sim.shots) if (!s.gone) stepShot(s)
    shotClash()
    sim.shots = sim.shots.filter((s) => !s.gone)

    for (const m of sim.mines) {
      m.arm -= DT
      if (m.fuse === Infinity && m.arm <= 0 && sim.tanks.some((t) => t.id !== m.owner && t.alive && t.safe <= 0 && hypot(t.x - m.x, t.y - m.y) < 30)) m.fuse = 0.06
      if (m.fuse !== Infinity) {
        m.fuse -= DT
        if (m.fuse <= 0) { m.gone = true; explode(m.x, m.y, 58, 2, m.owner, 'mine') }
      }
    }
    sim.mines = sim.mines.filter((m) => !m.gone)

    for (const b of sim.barrels) {
      if (b.fuse < 0) continue
      b.fuse -= DT
      if (b.fuse <= 0) { b.gone = true; explode(b.x, b.y, 88, 2, b.by ?? -1, 'barrel') }
    }
    sim.barrels = sim.barrels.filter((b) => !b.gone)

    for (const m of sim.meteors) {
      if (m.wait > 0) {
        m.wait -= DT
        if (m.wait <= 0) {
          const foe = sim.tanks[m.foe]
          const at = foe.alive ? foe : sim.bases[m.foe]
          const lead = m.n % 3 === 0 ? 0 : rnd() * 0.9
          m.x = clamp(at.x + (at.vx || 0) * lead + (rnd() - 0.5) * 110, 20, FIELD_W - 20)
          m.y = clamp(at.y + (at.vy || 0) * lead + (rnd() - 0.5) * 110, 20, FIELD_H - 20)
          emit('mark', { x: m.x, y: m.y })
        }
        continue
      }
      m.fall -= DT
      if (m.fall <= 0) { m.gone = true; if (!over) explode(m.x, m.y, 60, 1, m.owner, 'meteor', 3) }
    }
    sim.meteors = sim.meteors.filter((m) => !m.gone)

    for (const c of sim.crates) {
      if (c.fall > 0) {
        c.fall -= DT
        if (c.fall <= 0) emit('land', { x: c.x, y: c.y })
        continue
      }
      c.ttl -= DT
      const near = sim.tanks.filter((t) => t.alive && hypot(t.x - c.x, t.y - c.y) < TANK_R + 20)
      if (near.length && !over) {
        near.sort((a, b) => hypot(a.x - c.x, a.y - c.y) - hypot(b.x - c.x, b.y - c.y))
        c.gone = true
        take(near[0], c)
      } else if (c.ttl <= 0) c.gone = true
    }
    sim.crates = sim.crates.filter((c) => !c.gone)
  }

  return sim
}
