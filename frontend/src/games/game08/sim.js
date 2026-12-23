// 接水果大作戰的規則：同場搶水果、衝撞、丟擲，把水果送回自己的果汁攤才算分。
// 單位為像素（畫面 1280×720，y 向下），畫面需要知道的事都由事件通知。
import { approach, clamp, createCore, DT } from '../../shared/arcade/core.js'

export { DT }
export const W = 1280
export const H = 720
export const GROUND = 622

export const RULES = {
  seconds: 90,
  frenzyAt: 20,
  melonAt: [62, 38],
  capacity: 12,
  orderNeed: 3,
  orderBonus: 120,
  tiers: [[10, 3], [5, 2], [1, 1]]
}

export const FRUITS = {
  apple: { value: 10, r: 23, fall: 300 },
  orange: { value: 10, r: 22, fall: 320 },
  grape: { value: 15, r: 23, fall: 280 },
  cherry: { value: 15, r: 22, fall: 390 },
  peach: { value: 20, r: 25, fall: 350 },
  golden: { value: 50, r: 26, fall: 500 }
}
export const ORDERS = ['apple', 'orange', 'grape', 'cherry', 'peach']
export const POWERS = ['magnet', 'freeze', 'shield']

// 兩側的樹枝平台，可從下方穿過，按「下」跳下來
export const PLATFORMS = [
  { x: 372, y: GROUND - 168, w: 216 },
  { x: W - 372, y: GROUND - 168, w: 216 }
]
export const STALL_W = 158
export const RIM = 138 // 籃口離腳底的高度
export const BODY = 36 // 身體半寬

const SPEED = 440
const GRAVITY = 2600
const JUMP = 985
const DASH_SPEED = 1020
const DASH_TIME = 0.17
const DASH_COOLDOWN = 1.35
const SKID = 0.18 // 衝撞落空後的煞車時間，是對手反擊的機會
export const GUARD_MAX = 0.6
const GUARD_MIN = 0.15
const GUARD_COOLDOWN = 0.45

export function multOf(n) {
  for (const [need, m] of RULES.tiers) if (n >= need) return m
  return 1
}

function makeCat(id) {
  return {
    id,
    x: id === 0 ? 300 : W - 300,
    y: GROUND,
    vx: 0,
    vy: 0,
    face: id === 0 ? 1 : -1,
    ground: true,
    coyote: 0,
    buffer: 0,
    drop: 0, // 正在穿過平台往下
    dash: 0,
    dashIn: 0,
    dashHit: false,
    dashBuf: 0,
    throwBuf: 0,
    skid: 0,
    guard: 0,
    guardIn: 0,
    guardBuf: 0,
    throwIn: 0,
    throwT: 0,
    stun: 0,
    safe: 0,
    basket: [],
    bomb: null,
    bankIn: 0,
    bankMult: 0,
    bankSum: 0,
    magnet: 0,
    frozen: 0,
    shield: false,
    score: 0,
    stats: { caught: 0, best: 0, knocked: 0, stomps: 0, bombs: 0, guards: 0, orders: 0 }
  }
}

export function createSim({ seed = 1 } = {}) {
  const sim = createCore({ seed, seconds: RULES.seconds }, {
    frenzy: false,
    sudden: false,
    cats: [makeCat(0), makeCat(1)],
    items: [],
    melon: null,
    order: null, // 兩人搶同一張點單：先送到 3 顆指定水果的人拿獎金
    orderIn: 3,
    spawnIn: 0.2,
    powerIn: 9,
    bombIn: 7
  })
  const { emit, rnd } = sim
  const range = (a, b) => a + rnd() * (b - a)
  sim.moving = () => (sim.melon ? [...sim.cats, ...sim.items, sim.melon] : [...sim.cats, ...sim.items])
  sim.update = update
  sim.timeUp = timeUp
  sim.after = () => sim.cats.forEach((c) => moveCat(c, IDLE))
  let lastX = W / 2
  let melons = 0
  let lastSec = 0

  function addItem(kind, type, o = {}) {
    const it = {
      id: sim.nextId, kind, type, x: 0, y: 108, vx: 0, vy: 0, g: 900, fall: 320,
      r: kind === 'fruit' ? FRUITS[type].r : 24, hang: 0, bounces: 0, rot: 0, spin: range(-2.4, 2.4),
      owner: -1, avoid: -1, avoidT: 0, fuse: 0, passes: 0, age: 0, ...o
    }
    sim.nextId += 1
    it.px = it.x
    it.py = it.y
    sim.items.push(it)
    return it
  }

  // 連續兩顆不會落在同一處，逼玩家移動；整場左右機率相同
  function pickX() {
    let x = lastX
    for (let i = 0; i < 6 && Math.abs(x - lastX) < 150; i += 1) x = range(STALL_W + 50, W - STALL_W - 50)
    lastX = x
    return x
  }

  function spawnFruit() {
    const r = rnd()
    // 點單上的水果會多掉一些，兩人才有得搶
    const type = sim.order && rnd() < 0.24 ? sim.order.type : r < 0.06 ? 'golden' : r < 0.2 ? 'peach' : r < 0.38 ? 'cherry' : r < 0.56 ? 'grape' : r < 0.78 ? 'orange' : 'apple'
    addItem('fruit', type, { x: pickX(), hang: 0.6, fall: FRUITS[type].fall * (sim.frenzy ? 1.15 : 1) })
  }

  function orders() {
    if (sim.order) return
    sim.orderIn -= DT
    if (sim.orderIn > 0) return
    const list = ORDERS.filter((t) => t !== sim.lastOrder)
    const type = list[Math.floor(rnd() * list.length)]
    sim.lastOrder = type
    sim.order = { type, got: [0, 0] }
    emit('order', { fruit: type })
  }

  function deliver(cat, type) {
    if (sim.order?.type !== type) return
    sim.order.got[cat.id] += 1
    if (sim.order.got[cat.id] < RULES.orderNeed) {
      emit('orderStep', { id: cat.id, n: sim.order.got[cat.id] })
      return
    }
    const bonus = RULES.orderBonus * (sim.frenzy ? 2 : 1)
    cat.score += bonus
    cat.stats.orders += 1
    sim.order = null
    sim.orderIn = 2.5
    emit('orderDone', { id: cat.id, bonus, fruit: type })
  }

  function spawns() {
    const progress = 1 - sim.left / RULES.seconds
    sim.spawnIn -= DT
    if (sim.spawnIn <= 0) {
      spawnFruit()
      sim.spawnIn = (sim.frenzy ? 0.24 : 0.62 - progress * 0.18) * range(0.8, 1.2)
    }
    sim.powerIn -= DT
    if (sim.powerIn <= 0) {
      addItem('power', POWERS[Math.floor(rnd() * POWERS.length)], { x: pickX(), hang: 0.6, fall: 230, spin: 0 })
      sim.powerIn = range(8, 11)
    }
    sim.bombIn -= DT
    if (sim.bombIn <= 0) {
      addItem('bomb', 'bomb', { x: pickX(), hang: 0.6, fall: 340, spin: range(-1, 1) })
      sim.bombIn = sim.frenzy ? range(3.5, 5) : range(5, 8)
    }
    if (melons < RULES.melonAt.length && sim.left <= RULES.melonAt[melons]) {
      melons += 1
      sim.melon = { x: W / 2, y: -90, px: W / 2, py: -90, r: 74, hp: 6, landed: false, age: 0, hitT: 1, hurt: [0, 0] }
      emit('melon')
    }
  }

  // 把籃子裡最上面的 n 顆噴出來，任何人都能再接
  function spill(cat, n, dir = 0) {
    const out = cat.basket.splice(Math.max(0, cat.basket.length - n))
    out.forEach((type, i) => {
      const k = out.length > 1 ? i / (out.length - 1) - 0.5 : 0
      addItem('fruit', type, {
        x: cat.x + k * 40, y: cat.y - RIM - 8, vx: k * 460 + dir * 150 + range(-50, 50), vy: -range(560, 800),
        g: 1500, fall: 620, avoid: cat.id, avoidT: 0.45, spin: range(-9, 9)
      })
    })
    cat.bankIn = 0
    cat.bankMult = 0
    return out.length
  }

  // 回傳 true 代表真的打中（沒有被無敵或護盾擋下）
  function hurt(cat, { by, dir, stun, lose, push = 520, up = 300, how, safe = 2 }) {
    if (cat.safe > 0) return false
    if (cat.shield) {
      cat.shield = false
      cat.safe = 0.6
      cat.vx = dir * 240
      emit('block', { id: cat.id, x: cat.x, y: cat.y - 60 })
      return false
    }
    const lost = spill(cat, lose, dir)
    cat.stun = stun
    cat.safe = stun + safe
    cat.dash = 0
    cat.guard = 0
    cat.skid = 0
    cat.vx = dir * push
    cat.vy = -up
    cat.ground = false
    if (by >= 0 && by !== cat.id) sim.cats[by].stats.knocked += lost
    emit('hurt', { id: cat.id, by, how, lost, x: cat.x, y: cat.y - 55, dir })
    return true
  }

  function boom(x, y, by) {
    emit('boom', { x, y })
    sim.hitstop(0.09)
    for (const c of sim.cats) {
      const dx = c.x - x
      if (Math.hypot(dx, c.y - 60 - y) > 175) continue
      const hit = hurt(c, { by, dir: Math.sign(dx) || (c.id ? 1 : -1), stun: 0.8, lose: Math.ceil(c.basket.length * 0.7), push: 560, up: 620, how: 'boom' })
      if (hit && by >= 0 && by !== c.id) sim.cats[by].stats.bombs += 1
    }
    if (sim.melon?.landed && Math.abs(sim.melon.x - x) < 190) hitMelon(by, Math.sign(sim.melon.x - x) || 1, 2)
  }

  function hitMelon(by, dir, dmg = 1) {
    const m = sim.melon
    m.hp -= dmg
    m.hitT = 0
    m.dir = dir
    const y = m.y - m.r
    const pop = (type, vx, vy) => addItem('fruit', type, { x: m.x, y: y - 30, vx, vy, g: 1300, fall: 560, spin: range(-8, 8) })
    if (m.hp > 0) {
      emit('melonHit', { x: m.x, y, hp: m.hp, dir })
      pop(rnd() < 0.5 ? 'apple' : 'peach', -dir * range(90, 230), -range(640, 760))
      sim.hitstop(0.05)
      return
    }
    sim.melon = null
    const types = ['peach', 'apple', 'grape', 'golden', 'cherry', 'golden', 'orange', 'grape', 'apple', 'peach']
    types.forEach((t, i) => pop(t, (i - 4.5) * 88 + range(-20, 20), -range(780, 1060)))
    emit('melonBurst', { x: m.x, y, by })
    sim.hitstop(0.12)
  }

  function throwTop(cat) {
    const foe = sim.cats[1 - cat.id]
    cat.throwIn = 0.28
    cat.throwT = 0.2
    if (cat.bomb) {
      // 炸彈會拋向對手頭上，對手可以接住再丟回來
      const T = 0.62
      const x = cat.x
      const y = cat.y - RIM - 26
      const g = 1700
      const tx = clamp(foe.x + foe.vx * 0.12, 30, W - 30)
      const ty = foe.y - RIM
      cat.face = Math.sign(tx - x) || cat.face
      addItem('bomb', 'bomb', {
        x, y, vx: (tx - x) / T, vy: (ty - y - 0.5 * g * T * T) / T, g, fall: 2000,
        owner: cat.id, avoid: cat.id, avoidT: 0.5, passes: cat.bomb.passes + 1, spin: cat.face * 7
      })
      cat.bomb = null
      emit('throwBomb', { id: cat.id, x, y })
      return
    }
    const type = cat.basket.pop()
    cat.bankMult = 0
    addItem('shot', type, {
      x: cat.x + cat.face * 26, y: cat.y - RIM + 40, vx: cat.face * 900 + cat.vx * 0.25, vy: -120, g: 1100, fall: 2000,
      r: FRUITS[type].r, owner: cat.id, spin: cat.face * 16
    })
    emit('throw', { id: cat.id, x: cat.x + cat.face * 30, y: cat.y - RIM, fruit: type })
  }

  function moveCat(cat, inp) {
    const slow = cat.frozen > 0 ? 0.55 : 1
    const load = 1 - cat.basket.length * 0.024
    for (const k of ['coyote', 'buffer', 'drop', 'dashIn', 'throwIn', 'throwT', 'dashBuf', 'throwBuf', 'skid', 'guardIn', 'guardBuf', 'safe', 'magnet', 'frozen']) cat[k] = Math.max(0, cat[k] - DT)
    // 冷卻或硬直快結束時先按也算數
    if (inp.jumpPress) cat.buffer = 0.11
    if (inp.attackPress) cat.dashBuf = 0.12
    if (inp.powerPress) cat.throwBuf = 0.12
    if (inp.downPress) cat.guardBuf = 0.12

    const stunned = cat.stun > 0
    if (stunned) cat.stun = Math.max(0, cat.stun - DT)

    if (cat.guard > 0) {
      cat.guard = Math.max(0, cat.guard - DT)
      if (!cat.ground || (!inp.down && cat.guard < GUARD_MAX - GUARD_MIN)) cat.guard = 0
      if (cat.guard <= 0) cat.guardIn = GUARD_COOLDOWN
    }

    if (!stunned && cat.guard <= 0) {
      if (Math.abs(inp.x) > 0.2 && cat.dash <= 0) cat.face = Math.sign(inp.x)
      if (cat.dashBuf > 0 && cat.dashIn <= 0) {
        cat.dashBuf = 0
        cat.skid = 0
        cat.dash = DASH_TIME
        cat.dashIn = DASH_COOLDOWN
        cat.dashHit = false
        cat.vy = 0
        emit('dash', { id: cat.id, x: cat.x, y: cat.y, dir: cat.face })
      }
      if (cat.throwBuf > 0 && cat.throwIn <= 0 && (cat.bomb || cat.basket.length)) {
        cat.throwBuf = 0
        throwTop(cat)
      }
      // 在地面按住「下」：抱緊籃子，擋下衝撞
      if (cat.guardBuf > 0 && cat.guardIn <= 0 && cat.ground && cat.y >= GROUND && cat.dash <= 0) {
        cat.guard = GUARD_MAX
        cat.guardBuf = 0
        emit('brace', { id: cat.id, x: cat.x, y: cat.y })
      }
      if (inp.downPress && cat.ground && cat.y < GROUND - 1) {
        cat.drop = 0.18
        cat.ground = false
      }
      if (cat.buffer > 0 && (cat.ground || cat.coyote > 0)) {
        cat.vy = -JUMP * (cat.frozen > 0 ? 0.88 : 1) * (1 - cat.basket.length * 0.006)
        cat.ground = false
        cat.coyote = 0
        cat.buffer = 0
        cat.dash = 0
        emit('jump', { id: cat.id, x: cat.x, y: cat.y })
      }
    }

    if (cat.dash > 0) {
      cat.dash -= DT
      cat.vx = cat.face * DASH_SPEED * (cat.frozen > 0 ? 0.7 : 1)
      cat.vy = 0
      if (cat.dash <= 0) {
        cat.vx = cat.face * SPEED * load
        if (cat.ground) {
          cat.skid = SKID
          emit('skid', { id: cat.id, x: cat.x, y: cat.y, dir: cat.face })
        }
      }
    } else {
      const want = stunned || cat.guard > 0 ? 0 : inp.x * SPEED * load * slow * (cat.skid > 0 ? 0.3 : 1)
      const ice = cat.frozen > 0 ? 0.3 : 1
      const rate = stunned ? (cat.ground ? 1500 : 300) : (cat.ground ? 5200 : 3300) * ice
      cat.vx = approach(cat.vx, want, rate * DT)
      // 放開跳躍鍵會提早下墜；按「下」快速落地
      let g = GRAVITY
      if (!stunned && cat.vy < 0 && !inp.jump) g *= 2
      if (!stunned && cat.vy > -200 && inp.down) g *= 1.9
      cat.vy = Math.min(1300, cat.vy + g * DT)
    }

    const oldY = cat.y
    cat.x += cat.vx * DT
    cat.y += cat.vy * DT
    cat.x = clamp(cat.x, BODY, W - BODY)

    let floor = cat.y >= GROUND ? GROUND : null
    if (floor === null && cat.vy >= 0 && cat.drop <= 0) {
      for (const p of PLATFORMS) {
        if (Math.abs(cat.x - p.x) < p.w / 2 + 12 && oldY <= p.y + 0.5 && cat.y >= p.y) floor = p.y
      }
    }
    if (floor !== null) {
      if (!cat.ground) emit('land', { id: cat.id, x: cat.x, y: floor, v: cat.vy })
      cat.y = floor
      cat.vy = 0
      cat.ground = true
      cat.coyote = 0.09
    } else {
      cat.ground = false
    }
  }

  function bank(cat) {
    const near = cat.id === 0 ? cat.x < STALL_W : cat.x > W - STALL_W
    if (!near || cat.y < GROUND - 1 || cat.stun > 0 || cat.dash > 0 || !cat.basket.length || sim.sudden) {
      cat.bankMult = 0
      return
    }
    if (!cat.bankMult) {
      cat.bankMult = multOf(cat.basket.length)
      cat.bankSum = 0
      cat.bankIn = 0.09
      cat.bankN = 0
    }
    cat.bankIn -= DT
    if (cat.bankIn > 0) return
    const type = cat.basket.pop()
    const gain = FRUITS[type].value * cat.bankMult * (sim.frenzy ? 2 : 1)
    cat.score += gain
    cat.bankSum += gain
    deliver(cat, type)
    cat.bankN += 1
    cat.bankIn = 0.075
    emit('bank', { id: cat.id, fruit: type, gain, n: cat.bankN, x: cat.x, y: cat.y - RIM })
    if (!cat.basket.length) {
      cat.stats.best = Math.max(cat.stats.best, cat.bankSum)
      emit('banked', { id: cat.id, sum: cat.bankSum, n: cat.bankN, mult: cat.bankMult })
      cat.bankMult = 0
    }
  }

  // 兩人同時搶到時，先後順序每一步輪流，誰都不吃虧
  const turn = () => (Math.round(sim.time / DT) % 2 ? sim.cats : [sim.cats[1], sim.cats[0]])

  function clashes() {
    const [a, b] = turn()
    const dx = b.x - a.x
    const dy = b.y - a.y
    const dir = Math.sign(dx) || 1
    const near = Math.abs(dx) < BODY * 2 + 6 && Math.abs(dy) < 96
    if (near && a.dash > 0 && b.dash > 0) {
      for (const [c, d] of [[a, -dir], [b, dir]]) {
        c.dash = 0
        spill(c, 1, d)
        c.vx = d * 620
        c.vy = -320
        c.ground = false
        c.stun = 0.22
      }
      sim.hitstop(0.1)
      emit('clash', { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - 50 })
      return
    }
    for (const [c, foe, d] of [[a, b, dir], [b, a, -dir]]) {
      if (near && c.dash > 0 && !c.dashHit && c.face === d) {
        c.dashHit = true
        if (foe.guard > 0 && foe.safe <= 0) {
          // 擋下衝撞：換衝過來的人被彈開並掉水果，守方可以馬上反擊
          foe.guard = 0
          foe.guardIn = 0
          foe.dashIn = 0
          foe.face = -d
          foe.stats.guards += 1
          foe.stats.knocked += Math.min(2, c.basket.length)
          spill(c, 2, -d)
          Object.assign(c, { dash: 0, stun: 0.55, safe: 0, vx: -d * 560, vy: -330, ground: false })
          sim.hitstop(0.11)
          emit('guard', { id: foe.id, by: c.id, dir: d, x: foe.x - d * BODY, y: foe.y - 60 })
          continue
        }
        if (hurt(foe, { by: c.id, dir: d, stun: 0.42, lose: Math.max(2, Math.ceil(foe.basket.length * 0.4)), how: 'dash' })) sim.hitstop(0.08)
        c.dash = 0
        c.vx = d * 120
      }
      // 踩頭：偷走對手最上面的兩顆
      const above = c.y - (foe.y - RIM)
      if (c.vy > 160 && Math.abs(dx) < 54 && above > -8 && above < 34 && foe.safe <= 0 && c.stun <= 0) {
        c.vy = -JUMP * 0.82
        c.ground = false
        const blocked = foe.shield
        const n = blocked ? 0 : Math.min(2, foe.basket.length, RULES.capacity - c.basket.length)
        const taken = n ? foe.basket.splice(-n) : []
        hurt(foe, { by: c.id, dir: 0, stun: 0.38, lose: 0, push: 0, up: 0, how: 'stomp', safe: 0.9 })
        if (!blocked) {
          c.basket.push(...taken)
          c.stats.stomps += 1
          c.stats.knocked += taken.length
          sim.hitstop(0.06)
        }
        emit('stomp', { id: c.id, n: taken.length, x: foe.x, y: foe.y - RIM })
      }
    }
    // 站在地上時互相推擠，不會重疊
    if (near && a.ground && b.ground && a.dash <= 0 && b.dash <= 0) {
      const push = (BODY * 2 + 6 - Math.abs(dx)) * 0.12
      a.x = clamp(a.x - dir * push, BODY, W - BODY)
      b.x = clamp(b.x + dir * push, BODY, W - BODY)
    }
    const m = sim.melon
    if (m?.landed) {
      for (const c of turn()) {
        m.hurt[c.id] = Math.max(0, m.hurt[c.id] - DT)
        if (!sim.melon || m.hurt[c.id] > 0) continue
        const mdx = m.x - c.x
        const top = m.y - m.r * 2
        if (c.dash > 0 && Math.abs(mdx) < m.r + BODY && c.y > top + 20) {
          m.hurt[c.id] = 0.25
          const d = Math.sign(mdx) || c.face
          c.dash = 0
          c.vx = -d * 430
          c.vy = -260
          c.ground = false
          c.dashIn = Math.min(c.dashIn, 0.35)
          hitMelon(c.id, d)
        } else if (c.vy > 160 && Math.abs(mdx) < m.r && c.y > top - 6 && c.y < top + 46) {
          m.hurt[c.id] = 0.25
          c.vy = -JUMP * 0.86
          hitMelon(c.id, 0)
        }
      }
    }
  }

  function take(cat, it) {
    if (it.kind === 'fruit') {
      if (it.final) {
        cat.score += 1
        emit('final', { id: cat.id, x: it.x, y: it.y })
        sim.finish(cat.id)
        return true
      }
      if (cat.basket.length >= RULES.capacity) return false
      const before = multOf(cat.basket.length)
      cat.basket.push(it.type)
      cat.stats.caught += 1
      const n = cat.basket.length
      const m = multOf(n)
      emit('catch', { id: cat.id, fruit: it.type, x: it.x, y: cat.y - RIM, n, tier: m > before ? m : 0, full: n === RULES.capacity })
      return true
    }
    if (it.kind === 'power') {
      const foe = sim.cats[1 - cat.id]
      if (it.type === 'magnet') cat.magnet = 6
      else if (it.type === 'shield') cat.shield = true
      else foe.frozen = 3.2
      emit('power', { id: cat.id, power: it.type, x: it.x, y: cat.y - RIM })
      return true
    }
    // 已經拿著炸彈時，第二顆會直接引爆
    if (cat.bomb) {
      boom(it.x, it.y, it.owner)
      return true
    }
    cat.bomb = { fuse: it.passes ? Math.max(0.7, 1.75 * 0.86 ** it.passes) : 2.4, passes: it.passes, by: it.owner }
    emit('gotBomb', { id: cat.id, x: it.x, y: cat.y - RIM, passes: it.passes })
    return true
  }

  function stepItem(it) {
    it.age += DT
    it.avoidT -= DT
    if (it.hang > 0) {
      it.hang -= DT
      if (it.hang <= 0) emit('drop', { x: it.x, y: it.y })
      return true
    }
    if (it.rest) {
      it.fuse -= DT
      if (it.fuse <= 0) {
        boom(it.x, it.y, it.owner)
        return false
      }
      return true
    }
    it.vy = Math.min(it.fall, it.vy + it.g * DT)
    it.rot += it.spin * DT
    if (it.kind !== 'bomb' && it.kind !== 'shot' && !it.final) {
      for (const c of sim.cats) {
        const dx = c.x - it.x
        if (c.magnet > 0 && Math.abs(dx) < 300 && it.y < c.y - RIM && it.y > c.y - 480) it.x += dx * 3.4 * DT
      }
    }
    it.x += it.vx * DT
    it.y += it.vy * DT
    if (it.x < it.r || it.x > W - it.r) {
      if (it.kind === 'shot') {
        emit('splat', { x: it.x, y: it.y, fruit: it.type, wall: true })
        return false
      }
      it.x = clamp(it.x, it.r, W - it.r)
      it.vx *= -0.6
    }

    for (const c of turn()) {
      if (it.avoid === c.id && it.avoidT > 0) continue
      const dx = it.x - c.x
      if (it.kind === 'shot') {
        if (c.id === it.owner || Math.abs(dx) > BODY + it.r || it.y < c.y - RIM - 26 || it.y > c.y + 6) continue
        if (c.safe > 0) continue
        hurt(c, { by: it.owner, dir: Math.sign(it.vx), stun: 0.26, lose: c.guard > 0 ? 1 : 2, push: 300, up: 200, how: 'shot', safe: 0.8 })
        sim.hitstop(0.045)
        emit('splat', { x: it.x, y: it.y, fruit: it.type, hit: true })
        return false
      }
      if (c.stun > 0 || c.guard > 0) continue
      // 籃口判定：物件必須由上往下穿過籃口，左右略微放寬
      const rim = c.y - RIM
      const rel = it.vy - c.vy
      if (rel > 0 && Math.abs(dx) < 50 + it.r * 0.35 && it.y > rim - 16 && it.y < rim + 16 + rel * DT * 2) {
        if (take(c, it)) return false
      } else if (it.kind === 'bomb' && it.owner >= 0 && c.id !== it.owner && Math.abs(dx) < BODY + 14 && it.y > rim + 16 && it.y < c.y) {
        boom(it.x, it.y, it.owner)
        return false
      }
    }
    const m = sim.melon
    if (it.kind === 'shot' && m?.landed && Math.hypot(it.x - m.x, it.y - (m.y - m.r)) < m.r + it.r) {
      emit('splat', { x: it.x, y: it.y, fruit: it.type, hit: true })
      hitMelon(it.owner, Math.sign(it.vx))
      return false
    }

    if (it.y < GROUND - it.r) return true
    it.y = GROUND - it.r
    if (it.kind === 'bomb') {
      it.rest = true
      it.fuse = 0.75
      it.vx = 0
      emit('bombLand', { x: it.x, y: it.y })
      return true
    }
    const max = it.final ? 1e9 : it.type === 'golden' || it.kind === 'power' ? 2 : 1
    if (it.kind === 'shot' || it.bounces >= max) {
      emit('splat', { x: it.x, y: GROUND, fruit: it.type, power: it.kind === 'power' })
      return false
    }
    // 落地會彈起一次，還有機會搶救
    it.bounces += 1
    it.g = 1500
    it.fall = 700
    it.vy = it.final ? -820 : -760
    it.vx *= 0.5
    emit('bounce', { x: it.x, y: GROUND, fruit: it.type })
    return true
  }

  function timeUp() {
    const [a, b] = sim.cats
    if (a.score !== b.score) {
      sim.finish(a.score > b.score ? 0 : 1)
      return
    }
    // 同分：天上只落下一顆黃金果，先接到的人贏
    sim.sudden = true
    sim.items = []
    sim.melon = null
    sim.order = null
    for (const c of sim.cats) {
      Object.assign(c, makeCat(c.id), { score: c.score, stats: c.stats })
    }
    addItem('fruit', 'golden', { x: W / 2, y: 108, hang: 1.6, fall: 170, final: true, spin: 1 })
    emit('sudden')
  }

  function update(inputs) {
    sim.cats.forEach((c, i) => moveCat(c, inputs[i]))
    clashes()
    sim.cats.forEach(bank)
    for (const c of sim.cats) {
      if (!c.bomb) continue
      const beat = c.bomb.fuse < 0.8 ? 9 : 4 // 引線聲越來越急
      const before = Math.ceil(c.bomb.fuse * beat)
      c.bomb.fuse -= DT
      if (Math.ceil(c.bomb.fuse * beat) !== before) emit('fuse', { id: c.id, hot: beat > 4 })
      if (c.bomb.fuse <= 0) {
        const by = c.bomb.by
        c.bomb = null
        boom(c.x, c.y - RIM - 10, by)
      }
    }
    // stepItem 可能新增物件（炸彈把水果噴出來），所以先換掉清單再合併
    const list = sim.items
    sim.items = []
    const keep = list.filter((it) => stepItem(it) && sim.phase === 'fight')
    sim.items = keep.concat(sim.items)

    const m = sim.melon
    if (m) {
      m.age += DT
      m.hitT += DT
      if (!m.landed) {
        m.y += 210 * DT
        if (m.y >= GROUND) {
          m.y = GROUND
          m.landed = true
          emit('melonLand', { x: m.x, y: m.y })
        }
      } else if (m.age > 17) hitMelon(-1, 0, 99)
    }

    if (sim.phase !== 'fight' || sim.sudden) return
    spawns()
    orders()
    if (!sim.frenzy && sim.left <= RULES.frenzyAt) {
      sim.frenzy = true
      emit('frenzy')
    }
    const sec = Math.ceil(sim.left)
    if (sec <= 5 && sec > 0 && sec !== lastSec) emit('tick', { n: sec })
    lastSec = sec
  }

  return sim
}

const IDLE = { x: 0, down: false, jump: false }
