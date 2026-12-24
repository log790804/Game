// 空戰射擊的規則：左右兩個空域各自作戰，靠連鎖爆炸把敵機送進對手的空域。
// 座標以公尺計，每個空域的原點在底邊中央，y 向上。純規則，不碰畫面與音效。
import { createCore, clamp, approach, damp, gain, DT } from '../../shared/arcade/core.js'

export const FIELD = { w: 5.8, h: 9, gap: 0.6 }
export const HALF = FIELD.w / 2
// 空域中心到畫面中央的距離
export const OFFSET = HALF + FIELD.gap / 2
// 玩家可到的最左與最右
export const EDGE_X = HALF - 0.42
export const RULES = { hp: 4, wins: 2, seconds: 50, speed: 5.4, invul: 1.8, sendFrom: 3, chainSend: 8, meteorAt: 12, maxGen: 2 }
export const ROLL = { time: 0.36, cool: 1.4, refund: 0.35, speed: 9.5, r: 0.82, near: 0.5, soon: 0.16, burst: 1.9 }
export const BEAM = { cost: 50, time: 1.1, half: 0.34, dps: 46 }
export const SHOT = { every: 0.13, speed: 16 }
export const BLAST = { dmg: 4, boss: 5, life: 0.34, clear: 5 }
export const BOSS = { cost: 100, stay: 15, back: 0.6 }

// hp、碰撞半徑、爆炸半徑、擊破能量
export const KIND = {
  grunt: { hp: 2, r: 0.27, blast: 0.82, gauge: 0.6 },
  raider: { hp: 8, r: 0.33, blast: 1.1, gauge: 1.5 },
  heavy: { hp: 22, r: 0.36, blast: 1.55, gauge: 3 },
  comet: { hp: 2, r: 0.24, blast: 0.8, gauge: 0.7, sent: true },
  drone: { hp: 9, r: 0.3, blast: 1.15, gauge: 1.5, sent: true },
  meteor: { hp: 16, r: 0.5, blast: 1.9, gauge: 5, sent: true },
  boss: { hp: 150, r: 0.8, blast: 3.4, gauge: 15, sent: true }
}
export const ITEMS = ['power', 'missile', 'shield', 'energy']
// 二、三級火力的彈道：[橫向位置, 橫向速度]
const STREAMS = [[], [[-0.12, 0], [0.12, 0]], [[-0.2, -0.5], [0, 0], [0.2, 0.5]], [[-0.3, -1.6], [-0.14, 0], [0.14, 0], [0.3, 1.6]]]

const createPlayer = (id) => ({
  id, x: 0, y: 1.5, px: 0, py: 1.5, vx: 0, vy: 0, hp: RULES.hp, gauge: 0, lv: 1, cool: 0, invul: 0, roll: 0, rollCool: 0, rollDir: 1, beam: 0, beamChain: null,
  shield: false, missile: 0, missileCool: 0, dead: false, firing: false,
  stats: { kills: 0, maxChain: 0, sent: 0, back: 0, bosses: 0, items: 0, perfect: 0 }
})

export function createSim({ seed = 1, waves = true } = {}) {
  const sim = createCore({ seed }, {
    players: [createPlayer(0), createPlayer(1)],
    fields: [0, 1].map((id) => ({ id, foes: [], shots: [], bullets: [], blasts: [], bossQueue: [] })),
    first: 0, transit: [], gate: [0, 0], supply: null, supplyIn: 11, wins: [0, 0], round: 1, state: 'play', t: 0, wait: 0, nextWave: 0.4, left: RULES.seconds, sudden: false, rain: 0, waveNo: 0
  })
  const { rnd } = sim
  const R = (a, b) => a + rnd() * (b - a)
  const place = (o) => { o.px = o.x; o.py = o.y; return o }
  // 難度隨回合時間上升，0 到 1
  sim.heat = () => Math.min(1, sim.t / 30)
  sim.moving = () => {
    const list = [...sim.players]
    for (const f of sim.fields) list.push(...f.foes, ...f.shots, ...f.bullets)
    if (sim.supply) list.push(sim.supply)
    return list
  }

  // ---- 生成 ----
  function addFoe(f, kind, o) {
    const k = KIND[kind]
    const foe = place({ id: sim.nextId++, kind, hp: k.hp, max: k.hp, r: k.r, t: 0, x: 0, y: FIELD.h + 0.5, path: 'fall', v: 1.5, amp: 0, w: 2, ph: 0, vx: 0, fire: 0, hurt: 0, dead: false, gen: 0, ...o })
    foe.x0 = foe.x
    foe.y0 = foe.y
    f.foes.push(foe)
    return foe
  }
  sim.addFoe = addFoe
  function addBullet(f, x, y, vx, vy, big = false, src = 'foe') {
    if (f.bullets.length < 160) f.bullets.push(place({ id: sim.nextId++, x, y, vx, vy, r: big ? 0.13 : 0.09, big, src, grazed: false, dead: false }))
  }
  sim.addBullet = addBullet
  function aim(f, x, y, speed, spread = 0, src = 'foe') {
    const p = sim.players[f.id]
    const a = Math.atan2(p.y - y, p.x - x) + spread
    addBullet(f, x, y, Math.cos(a) * speed, Math.sin(a) * speed, false, src)
  }

  // 兩邊的編隊完全相同（右邊左右鏡射），輸贏只看操作
  function wave() {
    const heat = sim.heat()
    sim.waveNo += 1
    const pick = sim.waveNo % 5 === 0 ? 'fort' : ['cluster', 'snake', 'cross', 'wall', 'cluster'][Math.floor(rnd() * 5)]
    const cx = R(-1.7, 1.7)
    const v = 1.35 + heat * 0.75
    const list = []
    const armed = 1 + Math.floor(heat * 3.4)
    if (pick === 'cluster') {
      const ph = R(0, 6)
      list.push(['grunt', { x: cx, y: 9.9 }])
      for (let i = 0; i < 6; i += 1) list.push([i === 0 && heat > 0.25 ? 'raider' : 'grunt', { x: cx + Math.cos((i * Math.PI) / 3) * 0.66, y: 9.9 + Math.sin((i * Math.PI) / 3) * 0.66 }])
      list.forEach(([, o]) => Object.assign(o, { v, amp: 0.7, w: 1.4, ph }))
    } else if (pick === 'snake') {
      const ph = R(0, 6)
      for (let i = 0; i < 8; i += 1) list.push(['grunt', { x: 0, y: 9.4 + i * 0.52, v: v * 1.1, amp: 1.9, w: 1.7, ph: ph - (i * 0.52 * 1.7) / (v * 1.1) }])
    } else if (pick === 'cross') {
      for (let i = 0; i < 5; i += 1) for (const s of [-1, 1]) list.push(['grunt', { x: s * (3.3 + i * 0.62), y: 7.9 - (s > 0 ? 0.7 : 0), path: 'cross', v: 0.55 + heat * 0.3, vx: -s * (1.6 + heat * 0.5) }])
    } else if (pick === 'wall') {
      for (let i = -3; i <= 3; i += 1) list.push([i === 0 ? 'raider' : 'grunt', { x: i * 0.74, y: 9.5 + Math.abs(i) * 0.3, v: v * 0.85, amp: 0.35, w: 1.1 }])
    } else {
      const x = clamp(cx, -1.4, 1.4)
      list.push(['heavy', { x, path: 'hold', hold: 6.7, stay: 6, fire: 1.2 }])
      for (let i = 0; i < 6; i += 1) list.push(['grunt', { x, path: 'hold', hold: 6.7, stay: 6, orbit: 1.02, ph: (i * Math.PI) / 3 }])
    }
    for (let i = 0; i < armed && pick !== 'fort'; i += 1) list[Math.floor(rnd() * list.length)][1].fire = R(0.8, 2)
    for (const f of sim.fields) {
      const m = f.id ? -1 : 1
      for (const [kind, o] of list) addFoe(f, kind, { ...o, x: o.x * m, amp: (o.amp ?? 0) * m, vx: (o.vx ?? 0) * m, mirror: m })
    }
  }

  // 送往對手空域：先飛越中線，抵達前會在落點示警
  function send(from, kind, x, y, gen = 0, extra = {}) {
    const to = 1 - from
    const foe = sim.players[to]
    const x1 = kind === 'boss' ? 0 : clamp(rnd() < 0.55 ? foe.x + R(-1, 1) : R(-2.5, 2.5), -2.6, 2.6)
    sim.transit.push({ id: sim.nextId++, from, to, kind, x0: x, y0: y, x1, t: 0, dur: kind === 'bolt' ? 0.55 : kind === 'boss' ? 1.5 : 0.85, gen, ...extra })
    sim.players[from].stats.sent += 1
    sim.emit('send', { id: from, kind, x, y, gen })
  }
  sim.send = send

  function arrive(o) {
    const f = sim.fields[o.to]
    const y = FIELD.h + 0.3
    const heat = sim.heat()
    if (o.kind === 'bolt') return aim(f, o.x1, FIELD.h, 4.4 + o.gen * 0.4, 0, 'bolt')
    if (o.kind === 'comet') {
      const v = R(3.1, 4) + heat * 1.3 + o.gen * 0.7
      return addFoe(f, 'comet', { x: o.x1, y, v, vx: clamp((sim.players[o.to].x - o.x1) * R(0.1, 0.5), -1.4, 1.4), gen: o.gen })
    }
    if (o.kind === 'meteor') return addFoe(f, 'meteor', { x: o.x1, y: y + 0.4, v: 1.9 + heat * 0.5 + o.gen * 0.5, vx: clamp((sim.players[o.to].x - o.x1) * 0.12, -0.4, 0.4), gen: o.gen })
    if (o.kind === 'drone') return addFoe(f, 'drone', { x: o.x1, y, path: 'hold', hold: R(5.8, 7.4), stay: 3.4, fire: 0.9, gen: o.gen })
    if (f.foes.some((e) => e.kind === 'boss' && !e.dead)) return f.bossQueue.push(o)
    const hp = KIND.boss.hp * (o.returned ? BOSS.back : 1)
    addFoe(f, 'boss', { x: 0, y: 10, path: 'boss', hp, max: hp, fire: 1.6, by: o.from, returned: !!o.returned, look: o.look ?? o.from })
    return sim.emit('bossIn', { id: o.to, by: o.from, returned: !!o.returned })
  }

  // ---- 連鎖爆炸 ----
  const newChain = () => ({ id: sim.nextId++, n: 0, sent: 0, back: 0 })
  function kill(f, foe, chain, { quiet = false } = {}) {
    if (foe.dead) return
    foe.dead = true
    const k = KIND[foe.kind]
    const p = sim.players[f.id]
    if (quiet) { sim.emit('boom', { id: f.id, x: foe.x, y: foe.y, kind: foe.kind, n: 0, r: k.blast * 0.6 }); return }
    const c = chain ?? newChain()
    c.n += 1
    p.stats.kills += 1
    p.stats.maxChain = Math.max(p.stats.maxChain, c.n)
    f.blasts.push({ x: foe.x, y: foe.y, r: 0, max: k.blast, t: 0, chain: c, hit: new Set() })
    gain(sim, p, k.gauge * 0.6 + Math.min(0.4, c.n * 0.04))
    sim.emit('boom', { id: f.id, x: foe.x, y: foe.y, kind: foe.kind, n: c.n, r: k.blast })
    // 大連鎖：每串只送一顆巨型隕石
    if (c.n === RULES.meteorAt) send(f.id, 'meteor', foe.x, foe.y)
    if (foe.kind === 'boss') {
      p.stats.bosses += 1
      sim.hitstop(0.1)
      f.bullets.forEach((b) => { b.dead = true })
      sim.emit('bossDown', { id: f.id, x: foe.x, y: foe.y, returned: foe.returned })
      // 打爆的王會飛回去找原本的主人，只會來回一次
      if (!foe.returned) send(f.id, 'boss', foe.x, foe.y, 0, { returned: true, look: foe.look })
      return
    }
    // 每串連鎖最多送出 8 架，彗星來回兩次就燒盡，才不會越滾越多
    if (c.n < 2 || c.sent >= RULES.chainSend || foe.gen >= RULES.maxGen) return
    if (k.sent) {
      c.sent += 1
      p.stats.back += 1
      c.back += 1
      if (c.back === 3 || foe.kind === 'meteor') sim.emit('counter', { id: f.id, x: foe.x, y: foe.y })
      send(f.id, foe.kind, foe.x, foe.y, foe.gen + 1)
    } else if (c.n >= RULES.sendFrom && (c.n - RULES.sendFrom) % 2 === 0) {
      c.sent += 1
      send(f.id, c.n % 7 === 0 ? 'drone' : 'comet', foe.x, foe.y)
    }
  }
  function hurtFoe(f, foe, dmg, chain) {
    if (foe.dead || foe.y > FIELD.h + 0.25) return
    foe.hp -= dmg
    foe.hurt = 0.07
    if (foe.hp <= 0) kill(f, foe, chain)
  }

  function clearBullets(f, x, y, r) {
    for (const b of f.bullets) if (!b.dead && Math.hypot(b.x - x, b.y - y) < r) { b.dead = true; sim.emit('fizz', { id: f.id, x: b.x, y: b.y }) }
  }
  function hurt(p, src) {
    if (p.invul > 0 || p.roll > 0 || p.dead || sim.state !== 'play') return
    const f = sim.fields[p.id]
    clearBullets(f, p.x, p.y, 2.4)
    p.invul = RULES.invul
    if (p.shield) {
      p.shield = false
      sim.emit('shieldBreak', { id: p.id, x: p.x, y: p.y })
      return
    }
    p.hp -= 1
    p.lv = Math.max(1, p.lv - 1)
    p.beam = 0
    gain(sim, p, 14)
    sim.hitstop(0.07)
    sim.emit('hurt', { id: p.id, x: p.x, y: p.y, hp: p.hp, src })
    if (p.hp <= 0) { p.dead = true; sim.emit('down', { id: p.id, x: p.x, y: p.y }) }
  }
  sim.hurt = hurt

  // ---- 玩家 ----
  function updatePlayer(p, inp) {
    const f = sim.fields[p.id]
    p.invul = Math.max(0, p.invul - DT)
    p.rollCool = Math.max(0, p.rollCool - DT)
    p.cool -= DT
    if (p.dead) return
    if (inp.skillPress && p.roll <= 0 && p.rollCool <= 0) {
      p.roll = ROLL.time
      p.rollCool = ROLL.cool
      p.rollHits = 0
      p.rollDir = Math.sign(inp.x) || p.rollDir
      sim.emit('roll', { id: p.id, x: p.x, y: p.y, dir: p.rollDir })
      perfectRoll(p, f)
    }
    const len = Math.max(1, Math.hypot(inp.x, inp.y))
    const slow = p.beam > 0 ? 0.55 : 1
    if (p.roll > 0) {
      p.roll -= DT
      p.vx = (inp.x ? Math.sign(inp.x) * ROLL.speed : 0) * Math.min(1, p.roll / ROLL.time + 0.35)
      p.vy = (inp.y / len) * RULES.speed
    } else {
      p.vx = approach(p.vx, (inp.x / len) * RULES.speed * slow, 75 * DT)
      p.vy = approach(p.vy, (inp.y / len) * RULES.speed * slow, 75 * DT)
      if (inp.x) p.rollDir = Math.sign(inp.x)
    }
    p.x = clamp(p.x + p.vx * DT, -EDGE_X, EDGE_X)
    p.y = clamp(p.y + p.vy * DT, 0.45, FIELD.h - 1.2)

    if (inp.powerPress && p.beam <= 0) {
      if (p.gauge >= BOSS.cost) {
        p.gauge = 0
        clearBullets(f, p.x, p.y, 20)
        send(p.id, 'boss', p.x, p.y)
        sim.emit('summon', { id: p.id, x: p.x, y: p.y })
      } else if (p.gauge >= BEAM.cost) {
        p.gauge -= BEAM.cost
        p.beam = BEAM.time
        p.beamChain = newChain()
        sim.emit('beam', { id: p.id, x: p.x, y: p.y })
      } else sim.emit('empty', { id: p.id })
    }
    if (p.beam > 0) {
      p.beam -= DT
      for (const b of f.bullets) if (b.y > p.y && Math.abs(b.x - p.x) < BEAM.half + b.r) b.dead = true
      for (const e of f.foes) if (e.y > p.y && Math.abs(e.x - p.x) < BEAM.half + e.r) hurtFoe(f, e, BEAM.dps * DT, p.beamChain)
      hitSupply(p, p.x, BEAM.dps * DT, (y) => y > p.y)
    }

    p.firing = !!inp.attack && p.beam <= 0 && p.roll <= 0
    if (p.firing && p.cool <= 0) {
      p.cool = SHOT.every
      for (const [dx, vx] of STREAMS[p.lv]) f.shots.push(place({ id: sim.nextId++, x: p.x + dx, y: p.y + 0.35, vx, vy: SHOT.speed, dmg: 1, dead: false }))
      sim.emit('shot', { id: p.id, x: p.x, y: p.y, lv: p.lv })
    }
    if (p.missile > 0) {
      p.missile -= DT
      p.missileCool -= DT
      if (p.missileCool <= 0) {
        p.missileCool = 0.6
        for (const s of [-1, 1]) f.shots.push(place({ id: sim.nextId++, x: p.x + s * 0.3, y: p.y, vx: s * 3.5, vy: 2, dmg: 4, homing: true, age: 0, dead: false }))
        sim.emit('missile', { id: p.id, x: p.x, y: p.y })
      }
    }
  }

  // 完美翻滾：快被打中的瞬間才翻，周圍的子彈全部消失，其中幾顆化成彗星飛向對手
  function perfectRoll(p, f) {
    const close = (o, r) => !o.dead && Math.hypot(o.x - p.x, o.y - p.y) < r
    // 快子彈用距離判斷太嚴，所以再算「維持方向的話，soon 秒內會不會打中」，快慢子彈的難度才一致
    const soon = (b) => {
      const dx = b.x - p.x
      const dy = b.y - p.y
      const t = clamp(-(dx * b.vx + dy * b.vy) / (b.vx ** 2 + b.vy ** 2 || 1), 0, ROLL.soon)
      return !b.dead && Math.hypot(dx + b.vx * t, dy + b.vy * t) < b.r + 0.12
    }
    if (p.invul > 0 || !(f.bullets.some((b) => close(b, ROLL.near) || soon(b)) || f.foes.some((e) => e.kind !== 'boss' && close(e, e.r + ROLL.near - 0.1)))) return
    p.stats.perfect += 1
    p.rollCool = ROLL.time + ROLL.refund
    let n = 0
    for (const b of f.bullets) {
      if (!close(b, ROLL.burst)) continue
      b.dead = true
      if (n++ < 3) send(p.id, 'comet', b.x, b.y, 1)
      sim.emit('fizz', { id: f.id, x: b.x, y: b.y })
    }
    gain(sim, p, 6)
    sim.hitstop(0.05)
    sim.emit('perfect', { id: p.id, x: p.x, y: p.y })
  }

  // 翻滾：把碰到的子彈與彗星打回對手空域，成功反彈會縮短冷卻
  function deflect(p, f) {
    let n = 0
    for (const b of f.bullets) {
      if (b.dead || Math.hypot(b.x - p.x, b.y - p.y) > ROLL.r) continue
      b.dead = true
      n += 1
      send(p.id, 'bolt', b.x, b.y)
      sim.emit('reflect', { id: p.id, x: b.x, y: b.y })
    }
    for (const e of f.foes) {
      if (e.dead || e.rolled === p.rollCool || Math.hypot(e.x - p.x, e.y - p.y) > ROLL.r + e.r * 0.5) continue
      if (e.kind === 'comet') {
        e.dead = true
        n += 1
        p.stats.back += 1
        send(p.id, 'comet', e.x, e.y, e.gen + 1)
        sim.emit('reflect', { id: p.id, x: e.x, y: e.y })
      } else hurtFoe(f, e, 30 * DT)
    }
    if (!n) return
    p.rollHits += n
    p.rollCool = Math.min(p.rollCool, p.roll + ROLL.refund)
    gain(sim, p, 2 * n)
  }

  // ---- 敵機 ----
  function updateFoe(f, e) {
    e.t += DT
    e.hurt = Math.max(0, e.hurt - DT)
    const heat = sim.heat()
    if (e.path === 'fall') {
      e.y = e.y0 - e.v * e.t
      e.x = e.x0 + Math.sin(e.t * e.w + e.ph) * e.amp + e.vx * e.t
    } else if (e.path === 'cross') {
      e.x = e.x0 + e.vx * e.t
      e.y = e.y0 - e.v * e.t
    } else if (e.path === 'hold') {
      const k = Math.min(1, e.t / 1.3)
      const y = 9.8 + (e.hold - 9.8) * (1 - (1 - k) ** 3) - Math.max(0, e.t - e.stay) ** 2 * 2.2
      const a = e.orbit ? e.ph + e.t * 1.5 * (e.mirror ?? 1) : 0
      e.x = e.x0 + Math.sin(e.t * 0.8) * 0.5 * (e.mirror ?? 1) + (e.orbit ? Math.cos(a) * e.orbit : 0)
      e.y = y + (e.orbit ? Math.sin(a) * e.orbit : 0)
    } else {
      const k = Math.min(1, e.t / 1.4)
      e.x = Math.sin(e.t * 0.75) * 1.5
      e.y = 10 - 2.7 * (1 - (1 - k) ** 3) + Math.max(0, e.t - BOSS.stay) ** 2 * 1.6
    }
    const lim = HALF - 0.15
    if (e.path === 'fall' || e.path === 'hold') e.x = clamp(e.x, -lim, lim)

    if (e.fire > 0 && e.y < FIELD.h - 0.2 && e.y > 2.6) {
      e.fire -= DT
      if (e.fire <= 0) shootFrom(f, e, heat)
    }
    if (e.y < -0.8 || (e.path === 'boss' && e.t > BOSS.stay && e.y > 10.4) || (e.path === 'cross' && Math.abs(e.x) > 3.4 && Math.sign(e.x) === Math.sign(e.vx))) e.dead = true
  }
  function shootFrom(f, e, heat) {
    sim.emit('foeShot', { id: f.id, x: e.x, y: e.y, kind: e.kind })
    if (e.kind === 'boss') {
      e.step = (e.step ?? 0) + 1
      const mode = Math.floor(e.t / 3.4) % 3
      if (mode === 0) {
        for (let i = -2; i <= 2; i += 1) aim(f, e.x, e.y - 0.6, 3.3, i * 0.24, 'boss')
        e.fire = 0.95
      } else if (mode === 1) {
        for (let i = 0; i < 14; i += 1) {
          const a = (i / 14) * Math.PI * 2 + e.step * 0.22
          addBullet(f, e.x, e.y, Math.cos(a) * 2.3, Math.sin(a) * 2.3, true, 'boss')
        }
        e.fire = 1.15
      } else {
        const a = -Math.PI / 2 + Math.sin(e.step * 0.42) * 0.95
        for (const s of [-1, 1]) addBullet(f, e.x + s * 0.55, e.y - 0.4, Math.cos(a) * 3.1 * s, Math.sin(a) * 3.1, false, 'boss')
        e.fire = 0.14
      }
      if (e.returned) e.fire *= 1.25
      return
    }
    if (e.kind === 'heavy') {
      for (const s of [-1, 0, 1]) aim(f, e.x, e.y - 0.3, 3 + heat * 1.3, s * 0.3)
      e.fire = 1.5 - heat * 0.5
    } else {
      aim(f, e.x, e.y - 0.2, 3.2 + heat * 1.6, 0, KIND[e.kind].sent ? e.kind : 'foe')
      e.fire = e.kind === 'drone' ? 0.7 : heat > 0.5 ? 1.6 : 0
    }
  }

  // ---- 中央補給機：兩邊都打得到，最後一擊的人拿走 ----
  function hitSupply(p, x, dmg, yOk) {
    const s = sim.supply
    if (!s || !yOk(s.y)) return false
    const gx = x + (p.id ? OFFSET : -OFFSET)
    if (Math.abs(gx - s.x) > s.r) return false
    s.hp -= dmg
    s.hurt = 0.07
    s.share[p.id] += dmg
    if (s.hp <= 0) {
      sim.supply = null
      take(p, s.item)
      sim.emit('supply', { id: p.id, x: s.x, y: s.y, item: s.item })
    }
    return true
  }
  function take(p, item) {
    p.stats.items += 1
    if (item === 'power') { if (p.lv < 3) p.lv += 1; else gain(sim, p, 30) }
    if (item === 'missile') p.missile = 9
    if (item === 'shield') p.shield = true
    if (item === 'energy') gain(sim, p, 45)
  }
  sim.take = take
  function updateSupply() {
    const s = sim.supply
    if (!s) {
      sim.supplyIn -= DT
      if (sim.supplyIn > 0 || !waves) return
      sim.supplyIn = 13
      sim.supply = place({ x: 0, y: FIELD.h + 0.7, r: 0.9, hp: 34, max: 34, t: 0, hurt: 0, share: [0, 0], item: ITEMS[Math.floor(rnd() * ITEMS.length)] })
      sim.emit('supplyIn', { item: sim.supply.item })
      return
    }
    s.t += DT
    s.hurt = Math.max(0, s.hurt - DT)
    s.y -= 1.15 * DT
    if (s.y < 1.2) { sim.supply = null; sim.emit('supplyLost', {}) }
  }

  // ---- 每一步 ----
  function updateField(f) {
    const p = sim.players[f.id]
    for (const e of f.foes) updateFoe(f, e)
    if (f.bossQueue.length && !f.foes.some((e) => e.kind === 'boss' && !e.dead)) arrive(f.bossQueue.shift())
    if (p.roll > 0 && !p.dead) deflect(p, f)

    for (const s of f.shots) {
      if (s.homing) {
        s.age += DT
        let best = null
        let bd = 1e9
        for (const e of f.foes) {
          if (e.dead || e.y > FIELD.h) continue
          const d = Math.hypot(e.x - s.x, e.y - s.y)
          if (d < bd) { bd = d; best = e }
        }
        const a = best ? Math.atan2(best.y - s.y, best.x - s.x) : Math.PI / 2
        const k = Math.min(1, s.age * 2.5) * 90 * DT
        s.vx = damp(s.vx, 7) + Math.cos(a) * k
        s.vy = damp(s.vy, 7) + Math.sin(a) * k
        if (s.age > 2.5) s.dead = true
      }
      s.x += s.vx * DT
      s.y += s.vy * DT
      if (s.y > FIELD.h + 0.2 || s.y < -0.5 || Math.abs(s.x) > HALF + 0.5) { s.dead = true; continue }
      if (hitSupply(p, s.x, s.dmg, (y) => Math.abs(y - s.y) < 0.5)) {
        s.dead = true
        sim.emit('spark', { id: f.id, x: s.x, y: s.y })
        continue
      }
      for (const e of f.foes) {
        if (e.dead || e.y > FIELD.h + 0.25) continue
        const dx = e.x - s.x
        const dy = e.y - s.y
        const r = e.r + 0.1
        if (dx * dx + dy * dy > r * r) continue
        s.dead = true
        hurtFoe(f, e, s.dmg)
        if (!e.dead) sim.emit('spark', { id: f.id, x: s.x, y: s.y + 0.15 })
        break
      }
    }

    for (const b of f.blasts) {
      b.t += DT
      b.r = b.max * Math.min(1, b.t / 0.22)
      for (const e of f.foes) {
        if (e.dead || b.hit.has(e.id) || Math.hypot(e.x - b.x, e.y - b.y) > b.r + e.r * 0.6) continue
        b.hit.add(e.id)
        hurtFoe(f, e, e.kind === 'boss' ? BLAST.boss : BLAST.dmg, b.chain)
      }
      if (b.chain.n >= BLAST.clear) for (const s of f.bullets) if (!s.dead && Math.hypot(s.x - b.x, s.y - b.y) < b.r) { s.dead = true; gain(sim, p, 0.2); sim.emit('fizz', { id: f.id, x: s.x, y: s.y }) }
    }

    for (const b of f.bullets) {
      if (b.dead) continue
      b.x += b.vx * DT
      b.y += b.vy * DT
      if (b.y < -0.3 || b.y > FIELD.h + 0.6 || Math.abs(b.x) > HALF + 0.2) { b.dead = true; continue }
      if (p.dead) continue
      const d = Math.hypot(b.x - p.x, b.y - p.y)
      if (d < b.r + 0.12) {
        if (p.invul <= 0 && p.roll <= 0) { b.dead = true; hurt(p, b.src) }
      } else if (d < 0.45 && !b.grazed && p.invul <= 0) {
        b.grazed = true
        gain(sim, p, 1)
        sim.emit('graze', { id: p.id, x: (p.x + b.x) / 2, y: (p.y + b.y) / 2 })
      }
    }
    if (!p.dead && p.roll <= 0) {
      for (const e of f.foes) {
        if (e.dead || Math.hypot(e.x - p.x, e.y - p.y) > e.r + 0.13 || p.invul > 0) continue
        if (e.kind !== 'boss') kill(f, e, null, { quiet: true })
        hurt(p, KIND[e.kind].sent ? e.kind : 'foe')
      }
    }
    f.foes = f.foes.filter((e) => !e.dead)
    f.shots = f.shots.filter((s) => !s.dead)
    f.bullets = f.bullets.filter((b) => !b.dead)
    f.blasts = f.blasts.filter((b) => b.t < BLAST.life)
  }

  function startRound() {
    sim.round += 1
    sim.state = 'play'
    sim.t = 0
    sim.left = RULES.seconds
    sim.sudden = false
    sim.rain = 0
    sim.nextWave = 1.2
    sim.supplyIn = 11
    sim.waveNo = 0
    sim.players = sim.players.map((p) => ({ ...createPlayer(p.id), x: p.dead ? 0 : p.x, y: p.dead ? 1.5 : p.y, px: p.dead ? 0 : p.x, py: p.dead ? 1.5 : p.y, stats: p.stats, invul: 1.5, gauge: p.dead ? 30 : 0 }))
    sim.emit('round', { n: sim.round })
  }
  function endRound(winner) {
    sim.state = 'end'
    sim.wait = 2.6
    sim.supply = null
    sim.transit = []
    if (winner >= 0) sim.wins[winner] += 1
    for (const f of sim.fields) {
      f.bossQueue = []
      for (const b of f.bullets) sim.emit('fizz', { id: f.id, x: b.x, y: b.y })
      for (const e of f.foes) sim.emit('boom', { id: f.id, x: e.x, y: e.y, kind: e.kind, n: 0, r: 0.5 })
      f.bullets = []
      f.foes = []
      f.blasts = []
    }
    const last = winner >= 0 && sim.wins[winner] >= RULES.wins
    sim.emit('roundEnd', { winner, last })
    if (last) sim.finish(winner)
  }

  sim.update = (inputs) => {
    if (sim.state === 'end') {
      sim.players.forEach((p, i) => updatePlayer(p, { ...inputs[i], powerPress: false }))
      sim.fields.forEach(updateField)
      sim.wait -= DT
      if (sim.wait <= 0) startRound()
      return
    }
    sim.t += DT
    if (sim.left > 0) {
      sim.left = Math.max(0, sim.left - DT)
      if (sim.left === 0) {
        sim.sudden = true
        // 血量領先的人多保留一點生命，前面打得好不會白費
        const [a, b] = sim.players.map((p) => p.hp)
        sim.players.forEach((p, i) => { p.hp = (i ? b > a : a > b) ? 2 : 1; p.shield = false })
        sim.emit('sudden')
      }
    }
    if (waves) {
      sim.nextWave -= DT
      if (sim.nextWave <= 0) {
        wave()
        sim.nextWave = 2.7 - sim.heat() * 0.9
      }
      // 驟死：兩邊同時落下相同數量的彗星，越下越密
      if (sim.sudden) {
        sim.rain -= DT
        if (sim.rain <= 0) {
          sim.rain = Math.max(0.07, 0.55 - (sim.t - RULES.seconds) * 0.03)
          const x = R(-2.5, 2.5)
          const late = sim.t - RULES.seconds
          for (const f of sim.fields) {
            addFoe(f, 'comet', { x: f.id ? -x : x, v: 3.8 + late * 0.14, gen: RULES.maxGen })
            if (late > 8) aim(f, f.id ? x : -x, FIELD.h, 3.6 + late * 0.12)
          }
        }
      }
    }
    // 每一步輪流由不同玩家先結算，同時打中補給機時才公平
    sim.first = 1 - sim.first
    const order = [sim.first, 1 - sim.first]
    order.forEach((i) => updatePlayer(sim.players[i], inputs[i]))
    updateSupply()
    // 同時抵達的會排隊進場，避免疊成一團
    sim.gate = sim.gate.map((g) => g - DT)
    for (const o of sim.transit) {
      if (o.t + DT < o.dur) { o.t += DT; continue }
      if (o.kind === 'comet' && sim.gate[o.to] > 0) continue
      if (o.kind === 'comet') sim.gate[o.to] = 0.1
      o.t = o.dur
      arrive(o)
    }
    sim.transit = sim.transit.filter((o) => o.t < o.dur)
    order.forEach((i) => updateField(sim.fields[i]))
    const [a, b] = sim.players
    if (a.dead || b.dead) endRound(a.dead && b.dead ? -1 : a.dead ? 1 : 0)
  }
  return sim
}
