// 毛毛蟲卡丁車的規則：操控、甩尾、碰撞、尾巴、道具與圈數。沒有畫面相依，可直接用 Node 測試。
import { createCore, clamp, approach, damp, DT, gain } from '../../shared/arcade/core.js'
import { buildTrack, place, locate, gapS, inGap, isleAt, solid, COURSES, SHOULDER, FLY, AIR_G } from './track.js'
import { think } from './bot.js'

export { DT }
export const RULES = {
  laps: 3, soloLaps: 2, top: 29, reverse: -7, maxSeg: 8, startSeg: 3, segBonus: 0.009, segGap: 0.95,
  tiers: [0.7, 1.5, 2.5], tierBoost: [0.65, 1.15, 1.9], dash: 2.4, star: 5, shield: 7, spin: 1.05, gravity: 24, hopAir: 1.15, bomb: 0.8, silkFly: 0.28,
  // recover：打滑剩下這段時間內按甩尾可以回正；sprint：離終點這麼近就進入衝刺
  recover: 0.4, sprint: 300,
  // dodge：小跳後這段時間內被打中算完美閃避，與畫面上「跳！」提示出現的時間一致
  dodge: 0.3
}
export const ITEMS = {
  mushroom: '加速蘑菇', beetle: '追蹤甲蟲', peel: '香蕉皮', bubble: '泡泡護盾',
  star: '無敵星', pollen: '花粉彈', silk: '蠶絲鉤', swap: '互換位置'
}
export const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const other = (sim, k) => sim.karts[1 - k.id]
export const guarded = (k) => k.star > 0 || k.dash > 0 || k.inv > 0
const fast = (k) => k.boost > 0 || k.dash > 0 || k.star > 0

function makeKart(id, track) {
  // 兩位玩家並排在前，電腦在後排
  const p = place(track, id < 2 ? -7 : -13, [-2.6, 2.6, -4.2, 4.2][id])
  return {
    id, human: id < 2, ...p, i: 0, w: 8, v: 0, vy: 0, kx: 0, kz: 0, air: false, airT: 0, trick: 0, trickCd: 0, g: 24, big: false, ramped: false,
    steer: 0, drift: 0, charge: 0, tier: 0, slip: 0, off: false,
    boost: 0, dash: 0, star: 0, shield: 0, inv: 0, spin: 0, blind: 0, slow: 0, stick: 0, draft: 0, pull: 0,
    gauge: 0, seg: RULES.startSeg, crumb: 0, trail: [], tail: [], item: '', roll: 0, next: '', chain: 0, chainT: 0, hopT: 9, fresh: false, fumble: false, bumpCd: 0, biteCd: 0, padCd: 0, wallCd: 0, blockCd: 0,
    total: 0, lap: 0, best: 0, lapStart: 0, rank: id + 1, wrong: 0, revIn: 0,
    stats: { drift: 0, hits: 0, bites: 0, maxSeg: RULES.startSeg, topSpeed: 0, items: 0 }
  }
}

export function createSim({ seed = 1, course = seed % COURSES.length, cpus = 2, cpuLevel = 0.75, solo = false } = {}) {
  const track = buildTrack(course)
  const sim = createCore({ seed, ready: 2.4 }, {
    solo, // 只有一位真人，畫面不分割
    laps: solo ? RULES.soloLaps : RULES.laps,
    track, course, elapsed: 0, lead: -1, finalLap: false, duel: false, sprint: false,
    karts: Array.from({ length: 2 + cpus }, (_, i) => makeKart(i, track)),
    boxes: track.boxes.map((b) => ({ ...b, off: 0 })),
    leaves: track.leaves.map((b) => ({ ...b, off: 0 })),
    snails: track.snails.map((b, i) => ({ ...b, dir: 1, phase: i * 2 })),
    peels: [], beetles: [], bombs: [], drops: [], swap: null, launch: [9, 9]
  })
  sim.karts.forEach((k) => {
    k.total = gapS(track, 0, k.s)
    k.i = Math.floor(k.s / track.step) % track.n
    k.cpu = k.human ? null : { level: cpuLevel, state: {} }
    // 尾巴一開始就排在車後
    for (let j = 1; j < 30; j += 1) { const q = place(track, k.s - j * 0.4, k.d); k.trail.push([q.x, q.y, q.z]) }
    layTail(k)
    keep(k)
  })
  const base = sim.step
  sim.step = (inputs) => {
    sim.karts.forEach(keep)
    sim.beetles.forEach(keep)
    // 起跑加速：在「開始」前 0.4 秒內按下甩尾
    if (sim.phase === 'ready') inputs.forEach((inp, i) => { if (inp.driftPress) sim.launch[i] = sim.ready })
    base(inputs)
  }
  sim.update = (inputs) => update(sim, inputs)
  sim.after = () => { sim.karts.forEach((k) => drive(sim, k, think(sim, k, 0.6, (k.auto ??= {})))); settle(sim) }
  return sim
}

const keep = (o) => { o.px = o.x; o.py = o.y; o.pz = o.z; o.pa = o.a; if (o.tail) o.ptail = o.tail.map((t) => t.slice()) }

function update(sim, inputs) {
  if (sim.elapsed === 0) {
    sim.launch.forEach((t, i) => { if (t > 0 && t < 0.42) { speedUp(sim, sim.karts[i], 1, 'launch') } })
  }
  sim.elapsed += DT
  for (const k of sim.karts) {
    const inp = k.human ? inputs[k.id] : think(sim, k, k.cpu.level, k.cpu.state)
    drive(sim, k, inp)
    if (k.roll > 0) {
      k.roll -= DT
      if (k.roll <= 0) { k.item = k.next; sim.emit('ready', { id: k.id, item: k.item }) }
    } else if (inp.itemPress && k.item && k.spin <= 0) useItem(sim, k)
    if (inp.dashPress && k.gauge >= 100 && k.spin <= 0) {
      k.gauge = 0
      k.dash = RULES.dash
      k.drift = k.charge = k.tier = 0
      k.v = Math.max(k.v, RULES.top * 1.25)
      sim.emit('dash', at(k))
    }
  }
  settle(sim)
}

function settle(sim) {
  collide(sim)
  bites(sim)
  objects(sim)
  standings(sim)
}

const at = (k, more) => ({ id: k.id, x: k.x, y: k.y, z: k.z, ...more })

export function speedUp(sim, k, seconds, kind) {
  k.boost = Math.max(k.boost, seconds)
  k.v = Math.max(k.v, Math.min(RULES.top * 1.18, k.v + 9))
  sim.emit('boost', at(k, { kind, seconds }))
}

function topSpeed(sim, k) {
  let m = RULES.top * (1 + k.seg * RULES.segBonus)
  if (k.human) {
    // 落後補償：差距越大越快，兩位玩家才會一直碰得到彼此
    const behind = other(sim, k).total - k.total
    m *= 1 + clamp((behind - 10) / 110, 0, 1) * 0.15 + clamp((behind - 120) / 180, 0, 1) * 0.08
  } else {
    // 電腦跟著兩位玩家跑，製造車陣而不搶冠軍
    const mid = Math.max(sim.karts[0].total, sim.karts[1].total)
    m *= 0.9 + clamp((mid - 12 - k.total) / 60, -0.22, 0.12)
  }
  if (k.dash > 0) return m * 1.42
  if (k.boost > 0) return m * 1.34
  if (k.pull > 0) return m * 1.3
  if (k.star > 0) return m * 1.2
  if (k.stick > 0) m *= 0.62
  if (k.slow > 0) m *= 0.6
  if (k.off && !k.air) m *= 0.56
  return m
}

function drive(sim, k, inp) {
  const t = sim.track
  for (const c of ['boost', 'dash', 'star', 'shield', 'inv', 'slow', 'stick', 'pull', 'bumpCd', 'biteCd', 'padCd', 'wallCd', 'blockCd', 'trickCd']) if (k[c] > 0) k[c] = Math.max(0, k[c] - DT)
  if (k.blind > 0) k.blind = Math.max(0, k.blind - DT * (fast(k) ? 3 : 1))

  k.hopT += DT
  if (k.chainT > 0 && !k.drift && (k.chainT -= DT) <= 0) k.chain = 0

  const top = topSpeed(sim, k)
  if (k.spin > 0 && inp.driftPress && !k.fumble && !k.air) {
    // 打滑快結束時按甩尾可以立刻回正並加速；太早按就只能等它轉完
    if (k.spin <= RULES.recover) {
      k.spin = 0
      k.v = Math.max(k.v, RULES.top * 0.7)
      gain(sim, k, 8)
      speedUp(sim, k, 0.8, 'recover')
    } else { k.fumble = true; sim.emit('fumble', at(k)) }
  } else if (k.spin > 0) {
    k.spin -= DT
    k.v = damp(k.v, 2.2)
    k.steer = approach(k.steer, 0, DT * 6)
  } else {
    // 自動加油；按住煞車會減速再倒車
    if (inp.brake) {
      k.v = k.v > 0 ? k.v - 36 * DT : Math.max(RULES.reverse, k.v - 12 * DT)
    } else {
      if (k.v < top) k.v = Math.min(top, k.v + ((top - k.v) * 1.1 + (fast(k) ? 26 : 5)) * DT)
      else k.v -= (k.v - top) * (k.off ? 3.4 : 1.7) * DT
    }
    const x = clamp(inp.x || 0, -1, 1)
    k.steer = approach(k.steer, x, DT * (x && Math.sign(x) === Math.sign(k.steer || x) ? 8 : 13))
    steering(sim, k, inp, x)
  }

  k.x += (Math.cos(k.a) * k.v + k.kx) * DT
  k.z += (Math.sin(k.a) * k.v + k.kz) * DT
  k.kx = damp(k.kx, 4.5)
  k.kz = damp(k.kz, 4.5)

  // 賽道位置與進度
  const before = k.s
  const y = k.y
  locate(t, k.x, k.z, k.i, k)
  k.y = y // locate 會寫入地面高度，空中的車要保留自己的高度
  k.i = Math.floor(k.s / t.step) % t.n
  const ground = locY(t, k)
  k.total += gapS(t, before, k.s)
  k.off = Math.abs(k.d) > k.w
  walls(sim, k)

  // 開到斷崖就起飛；翻車或倒車滑進去也會被送到對岸
  if (!k.air && inGap(t, k.s)) leap(sim, k)
  if (k.air) {
    k.airT += DT
    k.vy -= k.g * DT
    k.y += k.vy * DT
    if (k.y <= ground) land(sim, k, inp, ground)
  } else k.y = ground

  k.stats.topSpeed = Math.max(k.stats.topSpeed, k.v)
  const last = k.trail[0]
  if (!last || Math.hypot(last[0] - k.x, last[2] - k.z) > 0.35) {
    k.trail.unshift([k.x, k.y, k.z])
    if (k.trail.length > 60) k.trail.pop()
  }
  layTail(k)
  drafting(sim, k)
  pickups(sim, k)

  // 引擎與輪胎聲的節拍
  if (k.human && (k.revIn -= DT * (0.5 + Math.abs(k.v) / 27)) <= 0) {
    k.revIn = 0.14
    sim.emit('rev', { id: k.id, v: Math.abs(k.v) })
    if (k.drift && !k.air) sim.emit('skid', { id: k.id, tier: k.tier })
  }

  // 逆向提示
  const away = Math.cos(wrapA(k.a - Math.atan2(t.tz[k.i], t.tx[k.i])))
  k.wrong = away < -0.3 && k.v > 3 ? k.wrong + DT : 0
}

const spot = {}
function locY(t, k) { locate(t, k.x, k.z, k.i, spot); return spot.y }

function steering(sim, k, inp, x) {
  if (inp.driftPress && k.air && k.airT > 0.08 && k.trickCd <= 0 && k.trick < 3 && k.ramped) {
    k.trick += 1
    k.trickCd = 0.42
    gain(sim, k, 7)
    sim.emit('trick', at(k, { n: k.trick }))
  } else if (inp.driftPress && !k.air && !k.drift) {
    hop(k, 2.7)
    // 連續亂跳不算閃避，要隔一段時間才有效
    k.fresh = k.hopT > 0.7
    k.hopT = 0
    sim.emit('hop', at(k))
  }
  if (!k.drift && inp.drift && !k.ramped && Math.abs(x) > 0.3 && k.v > 12) {
    k.drift = Math.sign(x)
    k.charge = 0
    k.tier = 0
    sim.emit('drift', at(k))
  }
  if (k.drift) {
    const inward = k.steer * k.drift
    k.a += k.drift * (1.24 + 0.86 * inward) * (k.air ? 0.6 : 1) * DT
    k.slip = approach(k.slip, k.drift * (0.42 + 0.2 * Math.max(0, inward)), DT * 2.6)
    if (!k.air && !k.off) {
      k.charge += DT * (1 + 0.5 * Math.max(0, inward))
      k.stats.drift += DT
      gain(sim, k, 8 * DT)
      const tier = RULES.tiers.filter((v) => k.charge >= v).length
      if (tier > k.tier) { k.tier = tier; sim.emit('tier', at(k, { tier })) }
    }
    if (!inp.drift || k.v < 9) {
      if (k.tier && k.v >= 9) {
        // 放開後很快接上下一次甩尾，加速會越來越久
        k.chain += 1
        k.chainT = 2.4
        speedUp(sim, k, RULES.tierBoost[k.tier - 1] * (1 + 0.15 * Math.min(4, k.chain - 1)), `mini${k.tier}`)
        if (k.chain > 1) { gain(sim, k, 3 * Math.min(4, k.chain)); sim.emit('chain', at(k, { n: k.chain })) }
      }
      k.drift = k.charge = k.tier = 0
    }
  } else {
    const grip = clamp(Math.abs(k.v) / 9, 0, 1) * (1 - 0.16 * clamp((k.v - RULES.top) / 12, 0, 1))
    k.a += k.steer * 1.36 * grip * Math.sign(k.v || 1) * (k.ramped ? 0.62 : k.air ? 0.4 : 1) * DT
    k.slip = approach(k.slip, k.steer * 0.12, DT * 3)
  }
  // 飛行時車頭會慢慢對準賽道，落地才接得上彎道
  if (k.ramped) k.a += wrapA(ahead(sim, k) - k.a) * 2.2 * DT
  // 蠶絲拉扯時順著賽道，不會被拉去撞牆
  if (k.pull > 0) k.a += wrapA(ahead(sim, k) - k.a) * 5 * DT
}
const ahead = (sim, k) => { const p = place(sim.track, k.s + 12, k.d * 0.5); return Math.atan2(p.z - k.z, p.x - k.x) }

function hop(k, vy) { k.air = true; k.airT = 0; k.vy = vy; k.g = RULES.gravity; k.trick = 0; k.ramped = false; k.big = false }

// 飛越：依滯空秒數算出初速，讓落點剛好在前方的路面上
function fly(sim, k, seconds, big) {
  const to = place(sim.track, k.s + k.v * seconds, k.d).y
  hop(k, (to - k.y) / seconds + (AIR_G * seconds) / 2)
  Object.assign(k, { g: AIR_G, ramped: true, big, padCd: 0.8, drift: 0, charge: 0, tier: 0 })
  sim.emit('ramp', at(k, { big, seconds }))
}
function leap(sim, k) {
  const p = place(sim.track, k.s)
  if (Math.cos(k.a - p.a) < 0.5) k.a = p.a
  k.v = Math.max(k.v, 27)
  k.spin = 0
  fly(sim, k, FLY, true)
}

function land(sim, k, inp, ground) {
  k.y = ground
  k.air = false
  sim.emit('land', at(k, { k: clamp(-k.vy / 14, 0, 1), big: k.big, ramped: k.ramped }))
  if (k.trick) speedUp(sim, k, 0.45 + k.trick * 0.4, 'trick')
  else if (k.big && k.spin <= 0) speedUp(sim, k, 0.4, 'landing')
  k.trick = 0
  k.ramped = k.big = false
  k.vy = 0
}

function walls(sim, k) {
  const t = sim.track
  // 中央分隔島：從兩側滑開
  const isle = isleAt(t, k.s)
  if (isle > 0.1 && Math.abs(k.d) < isle + 1 && !k.air) {
    const side = Math.sign(k.d) || 1
    const p = place(t, k.s, side * (isle + 1))
    k.x = p.x
    k.z = p.z
    k.d = p.d
    k.a += wrapA(p.a + side * 0.1 - k.a) * 6 * DT
    if (k.wallCd <= 0) { k.wallCd = 0.4; k.v *= 0.82; sim.emit('wall', at(k, { k: 0.4, stone: true })) }
  }
  const lim = k.w + SHOULDER - 0.9
  if (Math.abs(k.d) <= lim) return
  const side = Math.sign(k.d)
  const p = place(t, k.s, side * lim)
  k.x = p.x
  k.z = p.z
  k.d = side * lim
  // 往內推並把車頭帶回賽道方向，不會卡在牆上
  const into = Math.sin(wrapA(k.a - p.a)) * side * Math.sign(k.v || 1)
  k.a += wrapA(p.a - side * 0.12 - k.a) * 5 * DT
  if (into > 0.12 && k.wallCd <= 0) {
    k.wallCd = 0.35
    const hard = clamp(into * Math.abs(k.v) / 20, 0, 1)
    k.v *= 1 - 0.45 * hard
    const n = p.a - side * Math.PI / 2
    k.kx += Math.cos(n) * (3 + hard * 6)
    k.kz += Math.sin(n) * (3 + hard * 6)
    if (hard > 0.35) k.drift = k.charge = k.tier = k.chain = 0
    sim.emit('wall', at(k, { k: hard }))
  }
}

// 尾巴沿著走過的路徑排列
export function layTail(k) {
  const out = k.tail
  out.length = k.seg
  let from = [k.x, k.y, k.z]
  let i = 0
  let left = 1.5
  for (let j = 0; j < k.seg; j += 1) {
    while (i < k.trail.length) {
      const to = k.trail[i]
      const l = Math.hypot(to[0] - from[0], to[2] - from[2])
      if (l >= left) {
        from = from.map((v, c) => v + (to[c] - v) * (left / l))
        left = 0
        break
      }
      left -= l
      from = to
      i += 1
    }
    out[j] = from.slice()
    left = RULES.segGap
  }
}

function drafting(sim, k) {
  const lead = !k.air && k.v > 18 && sim.karts.find((o) => {
    if (o === k) return false
    const g = gapS(sim.track, k.s, o.s)
    return g > 3 && g < 15 && Math.abs(o.d - k.d) < 2.1
  })
  if (!lead) { k.draft = Math.max(0, k.draft - DT * 2); return }
  k.draft += DT
  if (k.draft > 1) {
    k.draft = 0
    gain(sim, k, 8)
    speedUp(sim, k, 0.9, 'draft')
  }
}

function addSeg(k, n) {
  k.seg = clamp(k.seg + n, 0, RULES.maxSeg)
  k.stats.maxSeg = Math.max(k.stats.maxSeg, k.seg)
}

const touch = (k, o, r, up = 1.7) => (k.x - o.x) ** 2 + (k.z - o.z) ** 2 < r * r && Math.abs(k.y - o.y) < up

function pickups(sim, k) {
  const t = sim.track
  for (const b of sim.boxes) {
    if (b.off > 0 || !touch(k, b, 2.2, 2.8)) continue
    b.off = 3
    const got = !k.item && k.roll <= 0
    if (got) { k.next = pickItem(sim, k); k.roll = 0.8 }
    sim.emit('box', { ...at(b), id: k.id, got })
  }
  for (const l of sim.leaves) {
    if (l.off > 0 || !touch(k, l, l.sky ? 2.6 : 2, l.sky ? 3.2 : 2)) continue
    l.off = 7
    eat(sim, k, l)
  }
  for (let i = sim.drops.length - 1; i >= 0; i -= 1) {
    const l = sim.drops[i]
    if (l.age < 0.5 || !touch(k, l, 1.7, 2)) continue
    sim.drops.splice(i, 1)
    eat(sim, k, l, true)
  }
  if (k.air) return
  if (k.padCd <= 0) {
    for (const p of t.pads) {
      if (Math.abs(gapS(t, p.s, k.s)) < 2.6 && Math.abs(k.d - p.d) < 2.2) { k.padCd = 0.8; speedUp(sim, k, sim.finalLap ? 1.6 : 1.1, 'pad') }
    }
    for (const r of t.ramps) {
      const g = gapS(t, r.s, k.s)
      if (g > -0.6 && g < 1 && Math.abs(k.d - r.d) < 3.6 && k.v > 10 && Math.cos(k.a - r.a) > 0.4) {
        k.v = Math.max(k.v, 22)
        fly(sim, k, RULES.hopAir, false)
      }
    }
  }
  for (const m of t.mud) if (touch(k, m, 2.8) && !fast(k)) { if (k.slow <= 0) sim.emit('mud', at(k)); k.slow = 0.35 }
  for (const s of t.stumps) {
    const d = Math.hypot(k.x - s.x, k.z - s.z)
    if (d > 2.3) continue
    const nx = (k.x - s.x) / (d || 1)
    const nz = (k.z - s.z) / (d || 1)
    k.x = s.x + nx * 2.32
    k.z = s.z + nz * 2.32
    if (k.wallCd > 0) continue
    k.wallCd = 0.4
    k.v *= 0.5
    // 往路寬較多的一側滑開，避免一直頂著樹樁
    const side = Math.sign(k.d - s.d) || 1
    k.kx += nx * 5 - Math.sin(s.a) * side * 8
    k.kz += nz * 5 + Math.cos(s.a) * side * 8
    k.drift = k.charge = k.tier = 0
    sim.emit('wall', at(k, { k: 0.8 }))
  }
  for (const s of sim.snails) if (touch(k, s, 2.2)) hit(sim, k, -1, 'snail')
}

function eat(sim, k, l, big = false) {
  // 吃滿 4 片葉子長一節；別人掉的節數直接接上
  k.crumb += 1
  if (big || k.crumb >= 4) { if (!big) k.crumb = 0; addSeg(k, 1) }
  gain(sim, k, big ? 6 : 2.5)
  sim.emit('leaf', { ...at(l), id: k.id, big })
}

// 領先者拿防守道具，落後者拿追趕道具
export function itemOdds(sim, k) {
  if (!k.human) return { mushroom: 3, peel: 2, beetle: 1.4, bubble: 1.5 }
  const gap = other(sim, k).total - k.total
  if (gap < -8) return { peel: 4, bubble: 3, mushroom: 1.4, pollen: 1.2 }
  if (gap < 35) return { mushroom: 3, beetle: 2.4, peel: 1.4, bubble: 1.4, pollen: 2, silk: gap > 4 ? 2.4 : 0 }
  return { mushroom: 2.6, beetle: 3, silk: 2, pollen: 1.4, star: 2.2, swap: 1.3 }
}
function pickItem(sim, k) {
  const odds = Object.entries(itemOdds(sim, k))
  let r = sim.rnd() * odds.reduce((a, [, w]) => a + w, 0)
  return odds.find(([, w]) => (r -= w) < 0)?.[0] ?? odds[0][0]
}

// 前方最近的對手：玩家優先鎖定另一位玩家
function targetOf(sim, k, range) {
  const foes = sim.karts.filter((o) => o !== k && o.total > k.total && o.total - k.total < range)
  if (k.human && foes.includes(other(sim, k))) return other(sim, k)
  return foes.sort((a, b) => a.total - b.total)[0] ?? null
}

export function useItem(sim, k) {
  const item = k.item
  const foe = k.human ? other(sim, k) : null
  k.item = ''
  k.stats.items += 1
  let target = null
  if (item === 'mushroom') speedUp(sim, k, 1.5, 'mushroom')
  if (item === 'star') k.star = RULES.star
  if (item === 'bubble') k.shield = RULES.shield
  if (item === 'peel') {
    // 放在尾巴後方，自己的尾巴不會擋到
    const p = place(sim.track, solid(sim.track, k.s - 3.4), clear(sim.track, k.s - 3.4, k.d))
    sim.peels.push({ ...p, fx: k.x, fy: k.y + 1.2, fz: k.z, owner: k.id, age: 0 })
    if (sim.peels.length > 16) sim.peels.shift()
  }
  if (item === 'beetle') {
    target = targetOf(sim, k, 220)
    sim.beetles.push(keepNew({ ...place(sim.track, k.s + 2.5, k.d), i: k.i, owner: k.id, target: target?.id ?? -1, age: 0 }))
  }
  if (item === 'pollen' && foe) {
    // 花粉彈拋向對手，落下才爆開
    target = foe
    sim.bombs.push({ by: k.id, target: foe.id, t: 0, x: k.x, y: k.y + 1.4, z: k.z })
  }
  if (item === 'silk') {
    target = targetOf(sim, k, 70)
    // 前方沒人可鉤時改成小加速，道具不會浪費
    if (!target) speedUp(sim, k, 0.9, 'mushroom')
    else if (!block(sim, target)) {
      k.pull = target.stick = 1.8
      k.silk = target.id
      gain(sim, k, 8)
      sim.emit('snare', at(target, { by: k.id }))
    }
  }
  if (item === 'swap' && foe) { target = foe; sim.swap = { a: k.id, t: 0.9 } }
  sim.emit('item', at(k, { item, target: target?.id ?? -1 }))
}
// 避開分隔島的橫向位置
function clear(t, s, d) { const w = isleAt(t, s); return w > 0.1 && Math.abs(d) < w + 1.2 ? (Math.sign(d) || 1) * (w + 1.2) : d }
const keepNew = (o) => { keep(o); return o }

// 護盾、無敵與狂衝都能擋下攻擊
function block(sim, k) {
  if (k.shield > 0) {
    k.shield = 0
    k.inv = Math.max(k.inv, 0.7)
    sim.emit('block', at(k, { pop: true }))
    return true
  }
  if (!guarded(k)) return false
  if ((k.star > 0 || k.dash > 0) && k.blockCd <= 0) {
    k.blockCd = 0.5
    sim.emit('block', at(k, { pop: false }))
  }
  return true
}

// 在被打中的前一瞬間小跳，可以完美閃避甲蟲、香蕉皮與衝撞
export const dodging = (k) => !k.ramped && k.fresh && k.hopT < RULES.dodge

export function hit(sim, k, by, kind) {
  if (block(sim, k)) return false
  if (dodging(k) && kind !== 'snail') {
    k.fresh = false
    k.inv = Math.max(k.inv, 0.6)
    gain(sim, k, 20)
    speedUp(sim, k, 0.9, 'dodge')
    sim.emit('dodge', at(k, { by, kind }))
    return false
  }
  k.spin = RULES.spin
  k.fumble = false
  k.inv = RULES.spin + 1.3
  k.v *= 0.35
  k.drift = k.charge = k.tier = k.boost = k.pull = k.draft = k.chain = 0
  const lost = Math.min(2, k.seg)
  addSeg(k, -lost)
  // 甲蟲把車炸上天，衝撞則是撞飛一小段
  const up = { beetle: 11.5, ram: 7, snail: 5 }[kind] ?? 0
  if (up && !k.air) hop(k, up)
  // 掉下來的節數散在路上，誰都能撿
  for (let j = 0; j < lost; j += 1) {
    let s = k.s + 6 + j * 3.4
    while (inGap(sim.track, s)) s += 4
    const p = place(sim.track, s, clear(sim.track, s, clamp(k.d + (sim.rnd() - 0.5) * 7, -k.w + 1, k.w - 1)))
    sim.drops.push({ ...p, fx: k.x, fz: k.z, age: 0 })
  }
  if (by >= 0 && by !== k.id) {
    sim.karts[by].stats.hits += 1
    gain(sim, sim.karts[by], 14)
  }
  gain(sim, k, 8)
  sim.emit('hit', at(k, { by, kind, lost }))
  return true
}

function collide(sim) {
  const list = sim.karts
  for (let i = 0; i < list.length; i += 1) {
    for (let j = i + 1; j < list.length; j += 1) {
      const a = list[i]
      const b = list[j]
      const dx = b.x - a.x
      const dz = b.z - a.z
      const d = Math.hypot(dx, dz) || 0.001
      if (d > 2.1 || Math.abs(a.y - b.y) > 1.4) continue
      const nx = dx / d
      const nz = dz / d
      const push = (2.1 - d) / 2
      a.x -= nx * push; a.z -= nz * push
      b.x += nx * push; b.z += nz * push
      const ra = a.star > 0 || a.dash > 0
      const rb = b.star > 0 || b.dash > 0
      if (ra !== rb) {
        const [win, lose, s] = ra ? [a, b, 1] : [b, a, -1]
        if (hit(sim, lose, win.id, 'ram')) { lose.kx = nx * s * 13; lose.kz = nz * s * 13 }
        continue
      }
      if (a.bumpCd > 0 || b.bumpCd > 0) continue
      a.bumpCd = b.bumpCd = 0.25
      // 衝得快、尾巴長的一方比較重
      const mass = (k) => 1 + k.seg * 0.05 + (k.boost > 0 ? 0.8 : 0)
      const f = 5 + Math.min(7, Math.abs(a.v - b.v) * 0.6)
      const share = mass(b) / (mass(a) + mass(b))
      a.kx -= nx * f * share * 2; a.kz -= nz * f * share * 2
      b.kx += nx * f * (1 - share) * 2; b.kz += nz * f * (1 - share) * 2
      sim.emit('bump', { x: (a.x + b.x) / 2, y: a.y, z: (a.z + b.z) / 2, a: a.id, b: b.id, k: clamp(f / 12, 0, 1) })
    }
  }
}

// 加速中撞上別人的尾巴會咬走一節
function bites(sim) {
  for (const k of sim.karts) {
    if (!fast(k) || k.biteCd > 0 || k.spin > 0) continue
    for (const o of sim.karts) {
      if (o === k || o.seg < 1 || o.star > 0 || o.shield > 0) continue
      const j = o.tail.findIndex((t) => t && (t[0] - k.x) ** 2 + (t[2] - k.z) ** 2 < 2 && Math.abs(t[1] - k.y) < 1.4)
      if (j < 0) continue
      const n = Math.min(o.seg, k.dash > 0 ? 2 : 1)
      addSeg(o, -n)
      addSeg(k, n)
      k.biteCd = 1.2
      k.stats.bites += n
      gain(sim, k, 10 * n)
      layTail(o)
      layTail(k)
      sim.emit('bite', { id: k.id, from: o.id, n, x: k.x, y: k.y, z: k.z })
      break
    }
  }
}

function objects(sim) {
  const t = sim.track
  for (const b of sim.boxes) if (b.off > 0) b.off -= DT
  for (const b of sim.leaves) if (b.off > 0) b.off -= DT
  for (const s of sim.snails) {
    const w = t.w[Math.floor(s.s / t.step) % t.n] - 1.5
    Object.assign(s, place(t, s.s, Math.sin(sim.time * 0.75 + s.phase) * w))
    s.dir = Math.sign(Math.cos(sim.time * 0.75 + s.phase))
  }
  for (let i = sim.drops.length - 1; i >= 0; i -= 1) if ((sim.drops[i].age += DT) > 14) sim.drops.splice(i, 1)
  for (let i = sim.peels.length - 1; i >= 0; i -= 1) {
    const p = sim.peels[i]
    p.age += DT
    const k = sim.karts.find((o) => !(o.id === p.owner && p.age < 0.8) && p.age > 0.35 && (!o.air || dodging(o)) && touch(o, p, 1.9))
    if (k) hit(sim, k, p.owner, 'peel')
    if (k || p.age > 40) sim.peels.splice(i, 1)
  }
  for (let i = sim.bombs.length - 1; i >= 0; i -= 1) {
    const b = sim.bombs[i]
    if ((b.t += DT) < RULES.bomb) continue
    sim.bombs.splice(i, 1)
    const foe = sim.karts[b.target]
    if (!block(sim, foe)) { foe.blind = 4.5; sim.emit('pollen', at(foe, { by: b.by })) }
  }
  for (let i = sim.beetles.length - 1; i >= 0; i -= 1) {
    const b = sim.beetles[i]
    b.age += DT
    const foe = sim.karts[b.target]
    const near = foe ? gapS(t, b.s, foe.s) : 999
    const want = near > -5 && near < 45 ? foe.d : 0
    const d = approach(b.d, clear(t, b.s + 4, want), DT * (near < 45 ? 11 : 6))
    Object.assign(b, place(t, b.s + 48 * DT, d))
    const p = sim.peels.findIndex((q) => touch(q, b, 1.6))
    const k = sim.karts.find((o) => o.id !== b.owner && touch(o, b, 2, 9))
    if (p >= 0) sim.peels.splice(p, 1)
    if (k) hit(sim, k, b.owner, 'beetle')
    if (k || p >= 0 || b.age > 10) {
      sim.emit('pop', { x: b.x, y: b.y, z: b.z })
      sim.beetles.splice(i, 1)
    }
  }
  if (sim.swap && (sim.swap.t -= DT) <= 0) {
    const a = sim.karts[sim.swap.a]
    const b = other(sim, a)
    sim.swap = null
    if (!block(sim, b)) {
      for (const key of ['x', 'y', 'z', 'a', 's', 'd', 'i', 'w', 'v', 'total', 'trail', 'tail', 'air', 'vy', 'g', 'big', 'ramped']) [a[key], b[key]] = [b[key], a[key]]
      for (const k of [a, b]) { k.drift = k.charge = k.tier = k.kx = k.kz = 0; k.inv = 1; layTail(k); keep(k) }
      sim.emit('swap', { a: a.id })
    }
  }
}

function standings(sim) {
  const order = [...sim.karts].sort((a, b) => b.total - a.total)
  order.forEach((k, i) => { k.rank = i + 1 })
  const [a, b] = sim.karts
  const gap = a.total - b.total
  // 差距超過 2 公尺才算超車，避免並排時一直跳
  const lead = gap > 2 ? 0 : gap < -2 ? 1 : sim.lead
  if (lead !== sim.lead) {
    if (sim.lead >= 0) sim.emit('overtake', at(sim.karts[lead], { last: sim.finalLap }))
    sim.lead = lead
  }
  if (sim.phase !== 'fight') return
  // 貼身對決：兩位玩家靠得很近時，雙方能量都漲得更快
  const apart = Math.abs(gap)
  if (sim.elapsed > 6 && (sim.duel ? apart > 40 : apart < 20)) { sim.duel = !sim.duel; sim.emit('duel', { on: sim.duel }) }
  if (sim.duel) { gain(sim, a, 3 * DT); gain(sim, b, 3 * DT) }
  if (!sim.sprint && sim.laps * sim.track.len - Math.max(a.total, b.total) < RULES.sprint) { sim.sprint = true; sim.emit('sprint', { gap: apart }) }
  for (const k of sim.karts) {
    const lap = Math.floor(k.total / sim.track.len)
    if (lap <= k.lap) continue
    k.lap = lap
    if (!k.human) continue
    const time = sim.elapsed - k.lapStart
    k.lapStart = sim.elapsed
    if (!k.best || time < k.best) k.best = time
    if (lap >= sim.laps) { sim.finish(k.id); return }
    sim.emit('lap', at(k, { lap: lap + 1, time }))
    if (lap === sim.laps - 1 && !sim.finalLap) { sim.finalLap = true; sim.emit('final') }
  }
}
