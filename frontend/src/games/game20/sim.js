// 雙人格鬥的規則與物理，不碰畫面。固定每步 1/120 秒，所以手感不受螢幕更新率影響。
import { MOVES, THROW, FIGHTERS, FIGHTER_IDS } from './moves.js'

export const DT = 1 / 120
export const RULES = { hp: 100, seconds: 60, wins: 2, gauge: 300, bar: 100, wall: 520, half: 26, tall: 108 }

const GRAVITY = 2300
const WALK = 235
const BACK = 190
const JUMP = 800
const BUFFER = 0.16
const PARRY = 0.12
export const CINE = 0.95 // 奧義特寫停多久
export const BOMB = { r: 24, fuse: 8, blast: 150 }
const EPS = 1e-9
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const EMPTY = { x: 0, down: false, downPress: false, jump: false, jumpPress: false, attackPress: false, power: false, powerPress: false, skill: false, skillPress: false }

function makeFighter(id, kind) {
  return {
    id, kind, def: FIGHTERS[kind], x: id ? 150 : -150, y: 0, vx: 0, vy: 0, face: id ? -1 : 1, ground: true,
    hp: RULES.hp, guard: 100, guardWait: 0, gauge: 0, state: 'free', t: 0, move: '', hit: false, stun: 0, invul: 0,
    walk: 0, guardT: 9, guardGap: 9, combo: 0, scale: 1, juggle: 0, bounced: false, armor: 0, chili: 0, burst: true, aim: 0, mash: 0, airMove: true, stage: 0, ticks: 0,
    tapDir: 0, tapT: 9, lastX: 0, buf: '', bufT: 0, bufDown: false, hurt: 0,
    stats: { dealt: 0, maxCombo: 0, parries: 0, throws: 0, specials: 0, clashes: 0, bursts: 0, bombs: 0 }
  }
}

export function createSim({ seed = 1, kinds = ['flame', 'volt'], seconds = RULES.seconds, items = true, select = false, tap = 0.24 } = {}) {
  kinds = [...kinds]
  let s = seed >>> 0 || 1
  const rnd = () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }

  const sim = {
    phase: 'ready', ready: 2.1, round: 1, wins: [0, 0], left: seconds, freeze: 0, time: 0, over: 0, roundWinner: -1, winner: -1, sudden: false,
    fighters: [], picks: null, shots: [], item: null, bomb: null, itemIn: 0, cine: null, duel: null, duelWait: 0, events: []
  }
  const emit = (type, data = {}) => sim.events.push({ type, ...data })

  function newRound(keep) {
    const old = sim.fighters
    sim.fighters = kinds.map((k, i) => makeFighter(i, k))
    sim.fighters.forEach((f, i) => {
      // 剩下的能量帶到下一局，輸的一方多補一格，讓比賽咬得更緊
      f.gauge = keep ? clamp(old[i].gauge + (sim.roundWinner === 1 - i ? RULES.bar : 0), 0, RULES.gauge) : RULES.bar
      if (keep) f.stats = old[i].stats
    })
    Object.assign(sim, { phase: 'ready', ready: 2.1, left: seconds, freeze: 0, shots: [], item: null, bomb: null, itemIn: 9 + rnd() * 3, cine: null, duel: null, duelWait: 0, sudden: false, roundWinner: -1, over: 0 })
    emit('round', { n: sim.round })
    emit('count', { n: 3 })
  }

  const foeOf = (f) => sim.fighters[1 - f.id]
  const set = (f, state) => { f.state = state; f.t = 0 }
  const addGauge = (f, v) => {
    const before = f.gauge
    f.gauge = clamp(f.gauge + v, 0, RULES.gauge)
    if (before < RULES.gauge && f.gauge >= RULES.gauge) emit('gaugeFull', { id: f.id })
  }
  const canAct = (f) => f.state === 'free' || f.state === 'dash' || f.state === 'guard'
  const faceFoe = (f) => { const d = foeOf(f).x - f.x; if (Math.abs(d) > 4) f.face = Math.sign(d) }

  function beginMove(f, name) {
    faceFoe(f)
    const m = MOVES[name]
    set(f, 'attack')
    f.move = name
    f.hit = false
    if (!m.air) f.vx = f.face * m.step
    if (m.rise) { f.vy = m.rise; f.ground = false; f.y = Math.max(f.y, 0.01) }
    if (m.plunge) { f.vy = 120; f.vx = f.face * 60 }
    if (m.air) f.airMove = false
    emit('swing', { id: f.id, move: name })
  }

  function beginSpecial(f) {
    f.gauge -= RULES.bar
    f.stats.specials += 1
    faceFoe(f)
    set(f, 'special')
    f.move = f.kind
    f.hit = false
    f.ticks = 0
    f.armor = f.kind === 'rock' ? 1 : 0
    emit('special', { id: f.id, kind: f.kind })
  }

  // 空中技能：每位角色不同，同樣用一格能量
  function beginAirSkill(f) {
    f.gauge -= RULES.bar
    f.stats.specials += 1
    faceFoe(f)
    set(f, 'airSkill')
    f.move = f.kind
    f.hit = false
    f.ticks = f.stage = 0
    f.airMove = false
    f.vx = 0
    f.aim = foeOf(f).x
    f.armor = f.kind === 'rock' ? 1 : 0
    emit('airSkill', { id: f.id, kind: f.kind, x: f.kind === 'volt' ? f.aim : f.x })
  }

  // 爆氣脫身：被連打時花一格能量把對手震開，每局限一次。奧義、摔投和完美格擋的硬直都逃不掉
  const canBurst = (f) => {
    const foe = foeOf(f)
    return f.hp > 0 && f.gauge >= RULES.bar && f.burst && foe.combo > 0 && (f.state === 'hit' || f.state === 'air')
      && foe.state !== 'ultimate' && !sim.shots.some((p) => p.by === foe.id && p.kind === 'tornado')
  }
  function beginBurst(f) {
    const foe = foeOf(f)
    f.gauge -= RULES.bar
    f.burst = false
    f.buf = ''
    f.stats.bursts += 1
    set(f, 'burst')
    f.vx = 0
    f.vy = f.ground ? 0 : 260
    f.airMove = true
    f.invul = 0.5
    f.juggle = 0
    foe.combo = 0
    for (const p of sim.shots) if (p.by === foe.id) p.gone = true
    if (Math.abs(foe.x - f.x) < 210 && Math.abs(foe.y - f.y) < 170 && foe.invul <= 0 && !['down', 'rise', 'ko'].includes(foe.state)) {
      set(foe, foe.ground ? 'hit' : 'air')
      foe.stun = 0.34
      foe.move = ''
      foe.buf = ''
      foe.armor = 0
      foe.vx = (Math.sign(foe.x - f.x) || f.face) * 620
      if (!foe.ground) foe.vy = 240
    }
    sim.freeze = 0.12
    emit('burst', { id: f.id, x: f.x, y: f.y + 60 })
  }

  function beginUltimate(f) {
    f.gauge = 0
    f.stats.specials += 1
    faceFoe(f)
    set(f, 'ultimate')
    f.move = f.kind
    f.hit = false
    f.ticks = 0
    f.stage = 0
    f.invul = 0.35
    f.vx = 0
    sim.freeze = 0
    sim.cine = { id: f.id, t: CINE }
    emit('ultimate', { id: f.id, kind: f.kind })
  }

  function tryAct(f) {
    if (!f.buf || f.bufT <= 0) return false
    const down = f.bufDown
    const b = f.buf
    let ok = true
    if (b === 'skill') {
      if (!f.ground) { if (f.gauge >= RULES.bar) beginAirSkill(f); else emit('noGauge', { id: f.id }) }
      else if (down && f.gauge >= RULES.gauge) beginUltimate(f)
      else if (f.gauge >= RULES.bar) beginSpecial(f)
      else { emit('noGauge', { id: f.id }); ok = true }
    } else if (b === 'throw') {
      if (!f.ground) return false
      faceFoe(f); set(f, 'throw'); f.vx = f.face * 120; emit('reach', { id: f.id })
    } else if (b === 'jump') {
      if (!f.ground) return false
      f.vy = JUMP; f.ground = false; f.y = 0.01; f.airMove = true
      f.vx = f.lastX * WALK * f.def.speed * 1.12
      set(f, 'free'); emit('jump', { id: f.id })
    } else if (!f.ground) {
      if (!f.airMove) return false
      beginMove(f, b === 'attack' ? 'airJab' : 'dive')
    } else if (down) beginMove(f, b === 'attack' ? 'upper' : 'sweep')
    else if (f.state === 'dash' && f.dashDir === f.face) beginMove(f, b === 'attack' ? 'rush' : 'fly')
    else beginMove(f, b === 'attack' ? 'jab1' : 'kick')
    f.buf = ''
    return ok
  }

  function readInput(f, i) {
    f.bufT -= DT
    f.tapT += DT
    f.guardT += DT
    const dir = Math.abs(i.x) > (Math.sign(i.x) === f.lastX ? 0.25 : 0.5) ? Math.sign(i.x) : 0 // 搖桿抖動不算連點
    if (dir && dir !== f.lastX) {
      if (f.tapDir === dir && f.tapT < tap) { f.wantDash = dir; f.tapDir = 0 } else { f.tapDir = dir; f.tapT = 0 }
    }
    f.lastX = dir
    // 完美格擋要抓時機：短時間內重複點按「下」不會再給判定
    f.guardGap += DT
    if (i.downPress) { if (f.guardGap > 0.4) f.guardT = 0; f.guardGap = 0 }
    const want = i.skillPress ? 'skill' : i.attackPress && i.powerPress ? 'throw' : i.attackPress ? 'attack' : i.powerPress ? 'power' : i.jumpPress ? 'jump' : ''
    if (want) {
      const both = (want === 'attack' && f.buf === 'power') || (want === 'power' && f.buf === 'attack')
      // 兩顆鍵相差 50 毫秒內都算同時按（摔投）
      if ((both && f.bufT > BUFFER - 0.05) || (f.state === 'attack' && f.t < 0.05 && f.ground && ((want === 'power' && f.move === 'jab1') || (want === 'attack' && f.move === 'kick')))) {
        f.buf = 'throw'
        if (f.state === 'attack') set(f, 'free')
      } else f.buf = want
      f.bufT = BUFFER
      f.bufDown = !!i.down
    }
  }

  // ---- 傷害 ----
  function damage(att, vic, dmg) {
    const v = Math.max(0.5, dmg * att.def.power / vic.def.tough * (att.chili > 0 ? 1.3 : 1))
    vic.hp = Math.max(0, vic.hp - v)
    vic.hurt = 1
    att.stats.dealt += v
    addGauge(att, v * 2.1)
    addGauge(vic, v * 1.7)
    return v
  }

  // 回傳 'hit' | 'guard' | 'parry' | 'armor' | ''
  function strike(att, vic, h) {
    if (sim.phase !== 'fight') return '' // 分出勝負後，還沒收完的招式不再打人
    if (vic.invul > 0 || ['down', 'rise', 'grabbed', 'ko', 'win'].includes(vic.state)) return ''
    const from = Math.sign(vic.x - (h.from ?? att.x)) || att.face
    const at = { x: clamp(h.at ?? vic.x - from * 18, vic.x - 40, vic.x + 40), y: vic.y + (h.h ?? 66) }
    const front = vic.face === -from
    if (front && vic.ground && canAct(vic) && !h.noParry && vic.guardT < PARRY && vic.state !== 'dash') {
      vic.stats.parries += 1
      addGauge(vic, 45)
      vic.guard = Math.min(100, vic.guard + 30)
      set(vic, 'free')
      vic.guardT = 9
      vic.invul = 0.25
      if (!h.shot) {
        set(att, 'hit'); vic.combo = 0; att.stun = 0.62; att.vx = -from * 260; att.move = ''
      }
      sim.freeze = 0.16
      emit('parry', { id: vic.id, ...at })
      return 'parry'
    }
    if (front && (vic.state === 'guard' || vic.state === 'block')) {
      vic.guard -= h.guard
      vic.guardWait = 1
      vic.vx = from * Math.min(330, h.push * 0.6 + 60)
      pushBack(att, vic, from, h)
      const v = Math.min(h.dmg * 0.1, Math.max(0, vic.hp - 1))
      vic.hp -= v
      sim.freeze = Math.max(sim.freeze, h.stop * 0.6)
      if (vic.guard <= 0) {
        vic.guard = 0
        set(vic, 'dizzy'); vic.stun = 1.9; vic.mash = 0
        sim.freeze = 0.18
        emit('guardBreak', { id: vic.id, ...at })
      } else {
        set(vic, 'block'); vic.stun = 0.12 + h.stun * 0.35
        emit('guard', { id: vic.id, k: h.guard / 20, ...at })
      }
      return 'guard'
    }
    if (vic.armor > 0) {
      vic.armor -= 1
      const v = damage(att, vic, h.dmg * 0.5)
      sim.freeze = 0.08
      emit('armor', { id: vic.id, dmg: v, ...at })
      return vic.hp <= 0 ? finishHit(att, vic, h, from, at, v) : 'armor'
    }
    const inCombo = ['hit', 'air', 'dizzy'].includes(vic.state)
    if (!inCombo || !att.combo) { att.combo = 0; att.scale = 1; vic.juggle = 0; vic.bounced = false }
    const counter = !inCombo && ['attack', 'throw', 'special', 'airSkill'].includes(vic.state)
    const v = damage(att, vic, h.dmg * att.scale * (counter ? 1.25 : 1))
    att.scale = Math.max(0.35, att.scale * 0.88)
    return finishHit(att, vic, h, from, at, v, counter)
  }

  function finishHit(att, vic, h, from, at, v, counter = false) {
    att.combo += 1
    att.stats.maxCombo = Math.max(att.stats.maxCombo, att.combo)
    vic.armor = 0
    vic.move = ''
    // 中招前按的技能不算數，免得誤觸爆氣
    if (vic.buf === 'skill') vic.buf = ''
    const dead = vic.hp <= 0
    const airborne = !vic.ground
    if (h.fly || airborne || dead || vic.state === 'dizzy' && h.heavy) {
      vic.juggle += 1
      set(vic, 'air')
      vic.ground = false
      vic.y = Math.max(vic.y, 0.01)
      vic.vx = from * (dead ? Math.max(520, h.push) : h.push)
      // 浮空越久越難接，避免無限連段
      vic.vy = Math.max(h.lift, airborne ? 210 : 160) * Math.max(0.35, 1 - vic.juggle * 0.09)
      if (dead) vic.vy = Math.max(vic.vy, 470)
    } else {
      set(vic, 'hit')
      vic.vx = from * h.push
    }
    vic.stun = h.stun + (counter ? 0.14 : 0)
    pushBack(att, vic, from, h)
    sim.freeze = Math.max(sim.freeze, h.stop + (counter ? 0.05 : 0) + (dead ? 0.2 : 0))
    emit('hit', { id: vic.id, by: att.id, dmg: v, k: clamp(h.dmg / 12, 0.15, 1), dir: from, move: h.key ?? '', elem: h.elem ?? '', heavy: !!h.heavy, counter, combo: att.combo, dead, ...at })
    return 'hit'
  }

  // 對手貼牆時，反作用力改推攻擊者
  function pushBack(att, vic, from, h) {
    if (h.shot || Math.abs(vic.x) < RULES.wall - 30 || Math.sign(vic.x) !== from) return
    att.vx = -from * Math.min(260, h.push * 0.7)
  }

  const boxOf = (f, m) => ({ a: Math.min(f.x + f.face * 6, f.x + f.face * m.reach), b: Math.max(f.x + f.face * 6, f.x + f.face * m.reach), lo: f.y + m.lo, hi: f.y + m.hi })
  const bodyOf = (f) => ({ a: f.x - RULES.half, b: f.x + RULES.half, lo: f.y, hi: f.y + (f.state === 'air' ? 80 : RULES.tall) })
  const overlap = (p, q) => p.a < q.b && q.a < p.b && p.lo < q.hi && q.lo < p.hi
  const isLive = (f, early = 0) => {
    if (f.state !== 'attack' || f.hit) return false
    const m = MOVES[f.move]
    return f.t >= m.wind - early - EPS && f.t < m.wind + m.live
  }

  // ---- 每種狀態 ----
  function updateFighter(f, i) {
    const foe = foeOf(f)
    f.t += DT
    f.invul = Math.max(0, f.invul - DT)
    f.chili = Math.max(0, f.chili - DT)
    if (f.buf === 'skill' && f.bufT > 0 && canBurst(f)) beginBurst(f)
    f.hurt = Math.max(0, f.hurt - DT * 2)
    f.guardWait -= DT
    if (f.guardWait <= 0 && f.state !== 'guard' && f.state !== 'block') f.guard = Math.min(100, f.guard + 26 * DT)
    if (f.hp <= 25 && f.hp > 0) f.gauge = Math.min(RULES.gauge, f.gauge + 7 * DT)
    f.walk = 0
    const speed = f.def.speed
    let friction = 9

    switch (f.state) {
      case 'free': {
        if (tryAct(f)) break
        if (f.wantDash && f.ground) {
          faceFoe(f)
          set(f, 'dash'); f.dashDir = f.wantDash
          if (f.dashDir !== f.face) f.invul = 0.13
          emit('dash', { id: f.id, back: f.dashDir !== f.face })
          break
        }
        if (f.ground) {
          faceFoe(f)
          if (i.down) { set(f, 'guard'); break }
          f.walk = f.lastX
          f.vx = f.lastX * (f.lastX === f.face ? WALK : BACK) * speed
          friction = 0
        } else {
          f.vx += f.lastX * 700 * DT
          f.vx = clamp(f.vx, -300 * speed, 300 * speed)
          friction = 0
        }
        break
      }
      case 'dash': {
        const back = f.dashDir !== f.face
        f.vx = f.dashDir * (back ? 460 : 560) * speed * (1 - f.t * (back ? 3 : 1.6))
        friction = 0
        if (f.t > 0.05 && !back && tryAct(f)) break
        if (f.t > (back ? 0.2 : 0.22)) set(f, 'free')
        break
      }
      case 'guard':
        friction = 16
        if (f.t > 0.22) faceFoe(f)
        if (tryAct(f)) break
        if (!i.down) set(f, 'free')
        break
      case 'block':
        if (f.t >= f.stun) set(f, i.down ? 'guard' : 'free')
        break
      case 'hit':
        friction = 7
        // 百裂拳會鎖住對手；出拳的人中途被打斷時要放開
        if (f.stun > 5 && foe.state !== 'ultimate') f.stun = f.t + 0.3
        if (f.t >= f.stun) { set(f, 'free'); foe.combo = 0 }
        break
      case 'dizzy':
        if (i.attackPress || i.powerPress || i.jumpPress || i.skillPress) { f.mash += 1; f.stun -= 0.09; emit('mash', { id: f.id }) }
        f.buf = ''
        if (f.t >= f.stun) { set(f, 'free'); f.guard = 60; f.invul = 0.3; foe.combo = 0 }
        break
      case 'air': friction = 0; break
      case 'burst': friction = 0; if (f.t >= 0.3) set(f, 'free'); break
      case 'airSkill': friction = f.stage ? 12 : 0; updateAirSkill(f, foe); break
      case 'down':
        friction = 8
        if (f.hp > 0 && f.t >= 0.42) { set(f, 'rise'); f.invul = 0.45; f.rollDir = f.lastX; foe.combo = 0; emit('rise', { id: f.id }) }
        break
      case 'rise':
        f.vx = (f.rollDir || 0) * 330
        friction = 0
        if (f.t >= 0.3) { f.vx = 0; set(f, 'free') }
        break
      case 'attack': {
        const m = MOVES[f.move]
        if (m.air) friction = 0
        else if (m.rise && !f.ground) friction = 0.6
        else friction = f.t < m.wind + m.live ? 3 : 11
        if (m.plunge && f.t >= m.wind - EPS && f.t - DT < m.wind - EPS) { f.vx = f.face * 430; f.vy = -760 }
        // 打中（或被擋）後可以接下一招，或取消成技能
        if (f.hit && f.t >= m.wind + 0.05 && f.buf && f.bufT > 0) {
          const chain = m.next?.[f.buf]
          if (f.buf === 'skill') { if (tryAct(f)) break }
          else if (chain && !f.bufDown) { f.buf = ''; beginMove(f, chain); break }
          else if (m.next && f.bufDown && (f.buf === 'attack' || f.buf === 'power')) { if (tryAct(f)) break }
          else if (f.move === 'upper' && f.buf === 'jump') { f.buf = ''; set(f, 'free'); f.vy = 700; f.vx = f.face * 150; f.ground = false; f.airMove = true; emit('jump', { id: f.id }); break }
        }
        if (f.t >= m.wind + m.live + m.rest && (f.ground || !m.rise)) set(f, 'free')
        break
      }
      case 'throw': {
        friction = 8
        if (f.t >= THROW.wind && f.t < THROW.wind + THROW.live && f.ground && foe.ground && foe.invul <= 0 && Math.abs(foe.x - f.x) < THROW.reach
          && !['hit', 'air', 'down', 'rise', 'dizzy', 'grabbed', 'ultimate', 'ko', 'block'].includes(foe.state)) {
          if (foe.state === 'throw') { techThrow(f, foe); break }
          set(f, 'hold'); set(foe, 'grabbed')
          foe.buf = ''; f.vx = foe.vx = 0; foe.move = ''; foe.armor = 0
          emit('grab', { id: f.id })
          break
        }
        if (f.t >= THROW.wind + THROW.live + THROW.rest) set(f, 'free')
        break
      }
      case 'hold':
        friction = 20
        foe.x = clamp(f.x + f.face * 46, -RULES.wall, RULES.wall)
        if (f.t < THROW.tech) { if (foe.buf === 'throw') techThrow(f, foe) }
        else if (f.t >= 0.42) {
          // 按住後方向可以把對手往背後摔
          if (f.lastX && f.lastX !== f.face) { f.face = -f.face; foe.x = clamp(f.x + f.face * 46, -RULES.wall, RULES.wall) }
          f.stats.throws += 1
          f.combo = 0
          set(foe, 'air'); foe.ground = false; foe.y = 40; foe.juggle = 0; foe.bounced = false
          const v = damage(f, foe, THROW.dmg)
          finishHit(f, foe, { push: 520, lift: 420, stun: 0.6, stop: 0.12, dmg: 12, heavy: true, fly: true, key: 'throw' }, f.face, { x: foe.x, y: 60 }, v)
          set(f, 'free'); f.stunFree = 0
          f.vx = 0
        }
        break
      case 'grabbed': if (foe.state !== 'hold') set(f, 'free'); break // 抓人的一方被飛行道具打中，要放開
      case 'special': updateSpecial(f, foe); friction = f.t < 0.42 && f.kind !== 'volt' && f.kind !== 'rock' ? 0 : 10; break
      case 'ultimate': updateUltimate(f, foe); friction = f.kind === 'flame' && f.stage === 0 ? 0 : 10; break
      case 'clash': friction = 12; break
      default:
    }
    f.wantDash = 0

    f.vx *= Math.exp(-friction * DT)
    f.x += f.vx * DT
    if (!f.ground) {
      f.vy -= GRAVITY * DT * (f.state === 'air' ? 0.82 : 1)
      f.y += f.vy * DT
      if (f.y <= 0) land(f)
    }
    // 重擊撞牆會反彈，讓場邊更有戲
    if (Math.abs(f.x) > RULES.wall) {
      const side = Math.sign(f.x)
      f.x = side * RULES.wall
      if (f.state === 'air' && !f.bounced && Math.abs(f.vx) > 330) {
        f.bounced = true
        f.vx = -side * 170
        f.vy = Math.max(f.vy, 380)
        const v = f.hp > 0 ? Math.min(3, Math.max(0, f.hp - 1)) : 0
        f.hp -= v
        foe.stats.dealt += v
        sim.freeze = Math.max(sim.freeze, 0.09)
        emit('wall', { id: f.id, x: side * (RULES.wall + 20), y: f.y + 50, dir: side, dmg: v })
      } else f.vx = 0
    }
  }

  function land(f) {
    const hard = f.vy < -300
    f.y = 0
    f.vy = 0
    f.ground = true
    f.airMove = true
    if (f.state === 'air') { set(f, 'down'); emit('slam', { id: f.id, x: f.x, k: hard ? 1 : 0.5 }); f.vx *= 0.45 }
    else {
      if (f.state === 'attack' && MOVES[f.move].air) { if (f.move === 'dive' && !f.hit) { f.t = MOVES.dive.wind + MOVES.dive.live } else set(f, 'free'); f.vx *= 0.3 }
      emit('land', { id: f.id, x: f.x })
    }
  }

  function techThrow(a, b) {
    for (const f of [a, b]) {
      set(f, 'hit'); f.stun = 0.2; f.vx = -f.face * 430; f.buf = ''; f.invul = 0.2; f.combo = 0
    }
    sim.freeze = 0.1
    emit('tech', { x: (a.x + b.x) / 2, y: 70 })
  }

  function shoot(f, o) {
    if (sim.phase !== 'fight') return
    sim.shots.push({ by: f.id, x: f.x + f.face * 50, y: 62, dir: f.face, speed: 0, r: 24, life: 2, hits: 1, wait: 0, gone: false, t: 0, ...o })
  }

  function updateSpecial(f, foe) {
    const near = (reach, lo, hi) => overlap(boxOf(f, { reach, lo, hi }), bodyOf(foe))
    const T = f.t
    if (f.kind === 'flame') {
      if (T < 0.12) f.vx = 0
      else if (T < 0.38 && !f.hit) {
        f.vx = f.face * 780
        if (near(74, 24, 104)) {
          const r = strike(f, foe, { key: 'special', elem: 'flame', dmg: 13, push: 560, lift: 420, stun: 0.55, stop: 0.15, guard: 24, heavy: true, fly: true })
          if (r) { f.hit = true; f.vx = r === 'hit' ? f.face * 160 : -f.face * 120 }
        }
      } else f.vx *= 0.9
      if (T > 0.72) set(f, 'free')
    } else if (f.kind === 'wind') {
      if (T >= 0.1 && T < 0.62) {
        f.vx = f.face * 290
        const n = Math.floor((T - 0.1) / 0.13 + EPS)
        if (n >= f.ticks && f.ticks < 4 && near(88, 10, 150)) {
          const last = n >= 3
          const r = strike(f, foe, { key: 'special', elem: 'wind', dmg: last ? 5 : 3, push: last ? 430 : 300, lift: last ? 500 : 0, stun: 0.36, stop: 0.05, guard: 7, heavy: last, fly: last })
          if (r) f.ticks = n + 1
          if (r === 'hit' && !last && foe.state === 'air') { foe.vx = f.face * 290; foe.vy = 190 }
        }
      }
      if (T > 0.84) set(f, 'free')
    } else if (f.kind === 'volt') {
      if (!f.hit && T >= 0.2) { f.hit = true; shoot(f, { kind: 'orb', speed: 520, r: 24, life: 2.2 }); emit('shoot', { id: f.id, kind: 'orb' }) }
      if (T > 0.52) set(f, 'free')
    } else {
      if (!f.hit && T >= 0.3) { f.hit = true; f.armor = 0; shoot(f, { kind: 'quake', speed: 600, r: 30, y: 16, life: 0.62 }); emit('shoot', { id: f.id, kind: 'quake', x: f.x + f.face * 50 }) }
      if (T > 0.72) set(f, 'free')
    }
    if (f.state === 'free') f.armor = 0
  }

  function updateAirSkill(f, foe) {
    const T = f.t
    const near = (reach, lo, hi) => overlap(boxOf(f, { reach, lo, hi }), bodyOf(foe))
    if (f.kind === 'flame') {
      // 隕火腳：帶火斜衝落地，落點會爆開
      if (f.stage === 0) {
        if (T < 0.1) f.vy = 60
        else { f.vx = f.face * 640; f.vy = -700 }
        if (T >= 0.1 && !f.hit && near(66, -24, 80)) f.hit = !!strike(f, foe, { key: 'airSkill', elem: 'flame', dmg: 10, push: 460, lift: 400, stun: 0.5, stop: 0.13, guard: 20, heavy: true, fly: true })
        if (f.state !== 'airSkill') return
        if (f.ground) {
          f.stage = 1; f.t = 0; f.vx = f.face * 140
          emit('blast', { id: f.id, kind: f.kind, x: f.x })
          if (!f.hit && Math.abs(foe.x - f.x) < 100 && foe.y < 50) { f.hit = true; strike(f, foe, { key: 'airSkill', elem: 'flame', dmg: 6, push: 380, lift: 300, stun: 0.4, stop: 0.09, guard: 14, heavy: true, fly: true, noParry: true, shot: true }) }
        }
      } else if (T > 0.26) set(f, 'free')
    } else if (f.kind === 'wind') {
      // 旋風升空：往前上方連轉三下，把人一起捲上去
      if (T >= 0.06 && T < 0.46) {
        f.vx = f.face * 250
        f.vy = 230
        const n = Math.floor((T - 0.06) / 0.13 + EPS)
        if (n >= f.ticks && f.ticks < 3 && near(86, -20, 130)) {
          const last = n >= 2
          const r = strike(f, foe, { key: 'airSkill', elem: 'wind', dmg: last ? 6 : 3.5, push: last ? 420 : 250, lift: last ? 430 : 260, stun: 0.4, stop: 0.05, guard: 7, heavy: last, fly: true })
          if (r) f.ticks = n + 1
          if (r === 'hit' && !last) { foe.vx = f.face * 250; foe.vy = 260 }
        }
      } else if (T < 0.06) f.vy = 80
      else if (T > 0.6 || f.ground) set(f, 'free')
    } else if (f.kind === 'volt') {
      // 天雷：先在對手腳下亮出標記，稍後劈下，走開或格擋都躲得掉
      if (T < 0.42) f.vy = Math.max(f.vy, 20)
      if (!f.hit && T >= 0.34) {
        f.hit = true
        emit('blast', { id: f.id, kind: f.kind, x: f.aim })
        if (Math.abs(foe.x - f.aim) < 36 + RULES.half) strike(f, foe, { key: 'airSkill', elem: 'volt', dmg: 10, push: 190, lift: 380, stun: 0.5, stop: 0.12, guard: 18, heavy: true, fly: true, shot: true })
      }
      if (T > 0.5 || (f.hit && f.ground)) set(f, 'free')
    } else if (f.stage === 0) {
      // 泰山壓頂：懸空一瞬後直直砸下，落地震開兩側
      if (T < 0.16) { f.vy = 90; f.vx = clamp((foe.x - f.x) * 4, -330, 330) } else { f.vx *= 0.98; f.vy = -1150 }
      if (T >= 0.16 && !f.hit && !f.ground && !foe.ground && near(48, -30, 70)) f.hit = !!strike(f, foe, { key: 'airSkill', elem: 'rock', dmg: 11, push: 260, lift: 60, stun: 0.6, stop: 0.13, guard: 22, heavy: true, fly: true })
      if (f.state !== 'airSkill') return
      if (f.ground) {
        f.stage = 1; f.t = 0; f.vx = 0; f.armor = 0
        sim.freeze = Math.max(sim.freeze, 0.05)
        emit('blast', { id: f.id, kind: f.kind, x: f.x })
        if (!f.hit && Math.abs(foe.x - f.x) < 125 && foe.y < 40) { f.hit = true; strike(f, foe, { key: 'airSkill', elem: 'rock', dmg: 10, push: 300, lift: 460, stun: 0.55, stop: 0.13, guard: 26, heavy: true, fly: true, noParry: true, shot: true }) }
      }
    } else if (T > 0.36) set(f, 'free')
    if (f.state === 'free') f.armor = 0
  }

  function updateUltimate(f, foe) {
    const T = f.t
    if (f.kind === 'flame') {
      if (f.stage === 0) {
        f.vx = f.face * 900
        const r = overlap(boxOf(f, { reach: 78, lo: 0, hi: 130 }), bodyOf(foe)) && strike(f, foe, { key: 'ultimate', elem: 'flame', dmg: 4, push: 20, lift: 0, stun: 1.5, stop: 0.1, guard: 40, heavy: false })
        if (r === 'hit' && foe.hp <= 0) { f.stage = 2; f.t = 0; f.vx = 0 } // 第一拳就打倒，不用再連打
        else if (r === 'hit') { f.stage = 1; f.t = 0; f.vx = 0; foe.stun = 9; if (!foe.ground) { foe.y = 0; foe.ground = true; set(foe, 'hit'); foe.stun = 9 } }
        else if (r === 'guard' || r === 'armor') { f.stage = 2; f.t = 0; f.vx = -f.face * 150 }
        else if (T > 0.5) { f.stage = 2; f.t = 0 }
      } else if (f.stage === 1) {
        f.vx = foe.vx = 0
        if (foe.hp > 0) foe.x = clamp(f.x + f.face * 62, -RULES.wall, RULES.wall)
        if (T >= f.ticks * 0.07 + 0.08 && f.ticks < 11) {
          f.ticks += 1
          foe.hurt = 1
          const v = Math.min(damage(f, foe, 1.7), 99)
          if (foe.hp <= 0) foe.hp = 0.5
          f.combo += 1
          f.stats.maxCombo = Math.max(f.stats.maxCombo, f.combo)
          emit('flurry', { id: foe.id, by: f.id, n: f.ticks, dmg: v, combo: f.combo, x: foe.x - f.face * 16, y: 36 + (f.ticks * 37 % 60), elem: 'flame' })
        }
        if (T >= 1.05) {
          foe.stun = 0
          const v = damage(f, foe, 12)
          finishHit(f, foe, { key: 'finish', elem: 'flame', dmg: 14, push: 760, lift: 620, stun: 0.7, stop: 0.24, heavy: true, fly: true }, f.face, { x: foe.x, y: 70 }, v)
          f.stage = 2; f.t = 0
        }
      } else if (T > 0.5) set(f, 'free')
    } else if (f.kind === 'wind') {
      if (!f.hit && T >= 0.15) { f.hit = true; shoot(f, { kind: 'tornado', speed: 270, r: 58, y: 80, life: 2.6, hits: 9 }); emit('shoot', { id: f.id, kind: 'tornado' }) }
      if (T > 0.75) set(f, 'free')
    } else if (f.kind === 'volt') {
      if (T >= 0.2 && T < 1.15) {
        if (f.stage === 0) { f.stage = 1; emit('beam', { id: f.id }) }
        const n = Math.floor((T - 0.2) / 0.1 + EPS)
        if (n >= f.ticks && f.ticks < 9 && overlap(boxOf(f, { reach: 1100, lo: 30, hi: 122 }), bodyOf(foe))) {
          const last = n >= 8
          const r = strike(f, foe, { key: 'beam', elem: 'volt', dmg: last ? 11 : 4.6, push: last ? 700 : 150, lift: last ? 480 : 0, stun: 0.4, stop: last ? 0.2 : 0.02, guard: 8, heavy: last, fly: last, noParry: n > 0 })
          if (r) f.ticks = n + 1
          if (r === 'parry') return
          if (r === 'hit' && !last && foe.state === 'air') { foe.vy = 110; foe.vx = f.face * 90 }
        }
      }
      if (T > 1.5) set(f, 'free')
    } else {
      if (f.stage === 0) { f.stage = 1; f.vy = 1050; f.ground = false; f.y = 0.01; f.vx = 0; f.invul = 0.9; emit('jump', { id: f.id }) }
      else if (f.stage === 1) {
        // 在空中會追向對手，落地震波要跳起來才躲得掉
        f.x += clamp(foe.x - f.x, -430 * DT, 430 * DT)
        if (f.ground) {
          f.stage = 2; f.t = 0; f.vx = 0
          sim.freeze = 0.14
          emit('quake', { id: f.id, x: f.x })
          const d = Math.abs(foe.x - f.x)
          if (foe.y < 70) strike(f, foe, { key: 'ultimate', elem: 'rock', dmg: d < 190 ? 33 : 22, push: 380, lift: 720, stun: 0.8, stop: 0.24, guard: 70, heavy: true, fly: true })
        }
      } else if (T > 0.6) set(f, 'free')
    }
  }

  const SHOT_HIT = {
    orb: { dmg: 11, push: 330, lift: 170, stun: 0.5, stop: 0.09, guard: 18, heavy: true, elem: 'volt' },
    quake: { dmg: 12, push: 200, lift: 600, stun: 0.6, stop: 0.12, guard: 24, heavy: true, fly: true, elem: 'rock' },
    tornado: { dmg: 4.6, push: 270, lift: 250, stun: 0.4, stop: 0.02, guard: 8, fly: true, elem: 'wind' }
  }

  function updateShots() {
    for (const p of sim.shots) {
      p.t += DT
      p.life -= DT
      p.wait -= DT
      p.x += p.dir * p.speed * DT
      if (p.life <= 0 || Math.abs(p.x) > RULES.wall + 60) p.gone = true
      const foe = sim.fighters[1 - p.by]
      const box = { a: p.x - p.r, b: p.x + p.r, lo: p.kind === 'quake' ? 0 : p.y - p.r, hi: p.kind === 'quake' ? 40 : p.kind === 'tornado' ? 210 : p.y + p.r }
      if (!p.gone && p.wait <= 0 && overlap(box, bodyOf(foe))) {
        const last = p.hits <= 1
        const base = SHOT_HIT[p.kind]
        const h = p.kind === 'tornado' && last ? { ...base, dmg: 9, push: 640, lift: 560, stop: 0.18, heavy: true } : base
        const r = strike(sim.fighters[p.by], foe, { ...h, shot: true, key: p.kind, from: p.x - p.dir * 40, noParry: p.kind === 'quake' })
        if (r === 'parry' && p.kind === 'orb') {
          // 完美格擋把電球打回去，每反彈一次就更快
          p.by = foe.id; p.dir *= -1; p.speed = Math.min(1100, p.speed * 1.3); p.life = 2; p.wait = 0.05
          emit('reflect', { id: foe.id, x: p.x, y: p.y })
        } else if (r === 'parry') p.gone = true
        else if (r) {
          p.hits -= 1
          p.wait = 0.13
          if (p.hits <= 0) p.gone = true
          else if (r === 'hit') { foe.vx = p.dir * p.speed + (p.x - foe.x) * 4; foe.vy = foe.y > 110 ? 60 : 260 }
        }
      }
    }
    for (const p of sim.shots) for (const q of sim.shots) {
      if (p !== q && p.by !== q.by && !p.gone && !q.gone && p.kind !== 'quake' && q.kind !== 'quake' && Math.abs(p.x - q.x) < p.r + q.r) {
        if (p.kind === q.kind) p.gone = q.gone = true
        else (p.kind === 'orb' ? p : q).gone = true
        emit('shotClash', { x: (p.x + q.x) / 2, y: 66 })
      }
    }
    for (const p of sim.shots) if (p.gone) emit('shotEnd', { kind: p.kind, x: p.x, y: p.y })
    sim.shots = sim.shots.filter((p) => !p.gone)
  }

  // ---- 拚招：重招互撞會進入連打角力 ----
  function checkClash() {
    const [a, b] = sim.fighters
    if (!isLive(a, 0.05) || !isLive(b, 0.05) || a.face === b.face) return false
    const ma = MOVES[a.move]
    const mb = MOVES[b.move]
    if (!overlap(boxOf(a, ma), boxOf(b, mb)) || Math.abs(a.x - b.x) > Math.max(ma.reach, mb.reach) + RULES.half) return false
    const x = (a.x + b.x) / 2
    a.hit = b.hit = true
    if (ma.heavy && mb.heavy && sim.duelWait <= 0 && a.y < 40 && b.y < 40) {
      for (const f of [a, b]) { set(f, 'clash'); f.mash = 0; f.vx = f.vy = 0; f.y = 0; f.ground = true; f.buf = '' }
      const mid = clamp(x, -RULES.wall + 60, RULES.wall - 60)
      a.x = mid - a.face * 44; b.x = mid - b.face * 44
      sim.duel = { t: 0, x: mid }
      sim.duelWait = 9
      sim.freeze = 0.12
      emit('duel', { x: mid, y: 70 })
    } else {
      for (const f of [a, b]) { set(f, 'hit'); f.stun = 0.16; f.vx = -f.face * 330; f.combo = 0 }
      sim.freeze = 0.08
      emit('clash', { x, y: 74 })
    }
    return true
  }

  sim.canBurst = canBurst

  function updateDuel(inputs) {
    const d = sim.duel
    const [a, b] = sim.fighters
    d.t += DT
    sim.fighters.forEach((f, i) => {
      const n = (inputs[i].attackPress ? 1 : 0) + (inputs[i].powerPress ? 1 : 0)
      if (n) { f.mash += n; emit('duelMash', { id: i, x: d.x, y: 70 }) }
      f.buf = ''
    })
    if (d.t < 1.7 && Math.abs(a.mash - b.mash) < 9) return
    sim.duel = null
    if (a.mash === b.mash) {
      for (const f of [a, b]) { set(f, 'hit'); f.stun = 0.25; f.vx = -f.face * 480 }
      emit('clash', { x: d.x, y: 74 })
      return
    }
    const w = a.mash > b.mash ? a : b
    const l = foeOf(w)
    w.stats.clashes += 1
    w.combo = 0
    set(w, 'free')
    addGauge(w, 40)
    emit('duelEnd', { id: w.id, x: d.x, y: 74 })
    finishHit(w, l, { key: 'duel', dmg: 11, push: 700, lift: 400, stun: 0.6, stop: 0.18, heavy: true, fly: true }, w.face, { x: l.x, y: 70 }, damage(w, l, 11))
  }

  function resolveHits() {
    if (checkClash()) return
    // 先判定兩邊再套用，兩人同時打中時才公平
    const hits = sim.fighters.filter((f) => isLive(f) && overlap(boxOf(f, MOVES[f.move]), bodyOf(foeOf(f))))
      .map((f) => ({ f, m: MOVES[f.move], key: f.move }))
    for (const { f, m, key } of hits) {
      const r = strike(f, foeOf(f), { ...m, key, h: clamp((m.lo + m.hi) / 2, 14, 96), at: f.x + f.face * m.reach })
      if (r) {
        f.hit = true
        if (r === 'hit' && hits.length === 1) f.vx *= 0.35
        if (key === 'dive' && r !== 'parry') { f.vy = 430; f.vx = -f.face * 130; f.t = MOVES.dive.wind + MOVES.dive.live }
      }
    }
  }

  function separate() {
    const [a, b] = sim.fighters
    const skip = ['air', 'down', 'grabbed', 'hold', 'ko']
    if (skip.includes(a.state) || skip.includes(b.state) || Math.abs(a.y - b.y) > 84) return
    const d = b.x - a.x
    const min = 50
    if (Math.abs(d) >= min) return
    const side = d === 0 ? (a.face || 1) : Math.sign(d)
    const push = Math.min((min - Math.abs(d)) / 2, 420 * DT)
    a.x = clamp(a.x - side * push, -RULES.wall, RULES.wall)
    b.x = clamp(b.x + side * push, -RULES.wall, RULES.wall)
    // 一方貼牆時由另一方全退
    const rest = min - Math.abs(b.x - a.x)
    if (rest > 0) { if (Math.abs(a.x) >= RULES.wall) b.x += side * Math.min(rest, 420 * DT); else if (Math.abs(b.x) >= RULES.wall) a.x -= side * Math.min(rest, 420 * DT) }
  }

  // ---- 炸彈：誰打到就飛向另一邊，來回越打越快，碰到人或引信燒完就爆 ----
  function dropBomb(x = 0) {
    sim.bomb = { x, y: 430, vx: 0, vy: 0, by: -1, fuse: BOMB.fuse, wait: 0, rally: 0, t: 0 }
    emit('bombDrop', { x })
  }
  sim.dropBomb = dropBomb

  function knock(b, by, dir, lift, boost = 1) {
    b.rally += 1
    b.by = by
    b.vx = dir * Math.min(1150, (540 + b.rally * 85) * boost)
    b.vy = lift
    b.y = Math.max(b.y, 6)
    b.wait = 0.18
    b.fuse = Math.max(b.fuse, 1.2)
  }

  // 這名角色目前揮出的攻擊範圍，用來打炸彈
  function swingBox(f) {
    if (f.state === 'attack') { const m = MOVES[f.move]; return f.t >= m.wind - EPS && f.t < m.wind + m.live ? boxOf(f, m) : null }
    if ((f.state === 'special' && ((f.kind === 'flame' && f.t > 0.12 && f.t < 0.38) || (f.kind === 'wind' && f.t > 0.1 && f.t < 0.62))) || (f.state === 'airSkill' && !f.stage && f.kind !== 'volt' && f.t > 0.1)) return boxOf(f, { reach: 82, lo: -20, hi: 120 })
    return null
  }

  function explode(b) {
    sim.bomb = null
    sim.itemIn = 9 + rnd() * 4
    emit('boom', { x: b.x, y: b.y, by: b.by, rally: b.rally })
    for (const f of sim.fighters) {
      const d = Math.hypot(f.x - b.x, f.y + 50 - b.y)
      if (d > BOMB.blast || f.state === 'ultimate' || f.state === 'hold') continue
      const r = strike(foeOf(f), f, { key: 'bomb', elem: 'flame', from: b.x, dmg: d < 95 ? 15 : 9, push: 560, lift: 540, stun: 0.6, stop: 0.16, guard: 34, heavy: true, fly: true, shot: true, noParry: true })
      if (r === 'hit' && b.by === 1 - f.id) sim.fighters[b.by].stats.bombs += 1
    }
  }

  function updateBomb() {
    const b = sim.bomb
    if (!b) return
    b.t += DT
    b.fuse -= DT
    b.wait -= DT
    b.vy -= (b.by < 0 && b.t < 2 && !b.landed ? 620 : 1500) * DT
    b.x += b.vx * DT
    b.y += b.vy * DT
    if (b.y <= 0) {
      b.y = 0
      if (b.vy < -160) emit('bombLand', { x: b.x })
      b.vy = b.vy < -160 ? -b.vy * 0.5 : 0
      b.vx *= b.vy ? 0.82 : Math.exp(-3 * DT)
      b.landed = true
      if (!b.vy && Math.abs(b.vx) < 90) b.by = -1
    }
    if (Math.abs(b.x) > RULES.wall) { b.x = Math.sign(b.x) * RULES.wall; b.vx *= -0.6 }
    if (b.fuse <= 0) { explode(b); return }
    if (b.wait > 0) return
    const ball = { a: b.x - BOMB.r, b: b.x + BOMB.r, lo: b.y, hi: b.y + BOMB.r * 2 }
    const hitters = sim.fighters.filter((f) => { const box = swingBox(f); return box && overlap(box, ball) })
    if (hitters.length === 2) {
      // 兩人同時打到：直直彈上天，誰也不吃虧
      knock(b, -1, 0, 760)
      emit('bombHit', { id: -1, x: b.x, y: b.y + BOMB.r, rally: b.rally })
      sim.freeze = Math.max(sim.freeze, 0.06)
      return
    }
    if (hitters.length) {
      const [f] = hitters
      const up = f.move === 'upper'
      knock(b, f.id, f.face, up ? 720 : f.move === 'sweep' ? 90 : 230, up ? 0.7 : f.state !== 'attack' || MOVES[f.move]?.heavy ? 1.15 : 1)
      sim.freeze = Math.max(sim.freeze, 0.05)
      emit('bombHit', { id: f.id, x: b.x, y: b.y + BOMB.r, rally: b.rally })
      return
    }
    if (b.by < 0) return
    const foe = sim.fighters[1 - b.by]
    if (foe.invul > 0 || ['down', 'rise', 'ko', 'grabbed'].includes(foe.state) || !overlap(ball, bodyOf(foe))) return
    const from = Math.sign(b.x - foe.x) || foe.face
    if (foe.ground && canAct(foe) && foe.state !== 'dash' && foe.guardT < PARRY && foe.face === from) {
      foe.guardT = 9
      foe.stats.parries += 1
      addGauge(foe, 45)
      set(foe, 'free')
      knock(b, foe.id, foe.face, 230, 1.25)
      sim.freeze = Math.max(sim.freeze, 0.1)
      emit('reflect', { id: foe.id, x: b.x, y: b.y + BOMB.r })
    } else explode(b)
  }

  function updateItem() {
    if (!items) return
    if (sim.bomb) return
    if (!sim.item) {
      sim.itemIn -= DT
      if (sim.itemIn <= 0) {
        const mid = (sim.fighters[0].x + sim.fighters[1].x) / 2
        // 第一次一定是炸彈，之後約三分之一；落在兩人正中間才公平
        if (!sim.bombed || rnd() < 0.34) { sim.bombed = true; dropBomb(clamp(mid, -400, 400)); return }
        sim.item = { kind: ['bun', 'chi', 'chili'][Math.floor(rnd() * 3)], x: clamp(-mid * 0.4 + (rnd() - 0.5) * 60, -380, 380), y: 430, t: 0 }
        emit('itemDrop', { kind: sim.item.kind, x: sim.item.x })
      }
      return
    }
    const it = sim.item
    it.t += DT
    if (it.y > 0) it.y = Math.max(0, it.y - 130 * DT)
    // 兩人同一瞬間碰到時，較近的人拿到
    const got = sim.fighters.filter((f) => ['free', 'dash', 'attack', 'guard'].includes(f.state) && Math.abs(f.x - it.x) < 40 && it.y < f.y + 100 && it.y > f.y - 30)
      .sort((p, q) => Math.abs(p.x - it.x) - Math.abs(q.x - it.x))[0]
    if (got) {
      if (it.kind === 'bun') got.hp = Math.min(RULES.hp, got.hp + 14)
      else if (it.kind === 'chi') addGauge(got, 100)
      else got.chili = 7
      emit('item', { id: got.id, kind: it.kind, x: it.x, y: it.y + 30 })
    }
    if (got || it.t > 11) { sim.item = null; sim.itemIn = 9 + rnd() * 4 }
  }

  // 摔投和百裂拳已經抓住人時，等這一招打完再判時間到
  const locked = () => sim.fighters.some((f) => f.state === 'hold' || (f.state === 'ultimate' && f.kind === 'flame' && f.stage === 1))

  function checkEnd() {
    const [a, b] = sim.fighters
    const dead = [a.hp <= 0, b.hp <= 0]
    let w = -2
    if (dead[0] && dead[1]) w = -1
    else if (dead[0]) w = 1
    else if (dead[1]) w = 0
    else if (sim.left <= 0 && !sim.duel && !sim.cine && !locked()) {
      const pa = Math.ceil(a.hp)
      const pb = Math.ceil(b.hp)
      if (pa === pb) { if (!sim.sudden) { sim.sudden = true; a.hp = b.hp = 1; emit('sudden') } } else w = pa > pb ? 0 : 1
    }
    if (w === -2) return
    sim.phase = 'ko'
    sim.over = 0
    sim.roundWinner = w
    sim.shots = []
    sim.bomb = null
    sim.duel = null
    if (w >= 0) sim.wins[w] += 1
    const byTime = !dead[0] && !dead[1]
    const perfect = w >= 0 && sim.fighters[w].hp >= RULES.hp
    emit('ko', { winner: w, byTime, perfect, last: w >= 0 && sim.wins[w] >= RULES.wins })
  }

  // ---- 選角：兩人同時挑，都確定後開打 ----
  function updateSelect(inputs) {
    sim.picks.forEach((p, i) => {
      const f = sim.fighters[i]
      f.t += DT
      const dir = Math.abs(inputs[i].x) > 0.3 ? Math.sign(inputs[i].x) : 0
      if (!p.ok && dir && dir !== p.last) {
        kinds[i] = FIGHTER_IDS[(FIGHTER_IDS.indexOf(kinds[i]) + dir + FIGHTER_IDS.length) % FIGHTER_IDS.length]
        f.kind = kinds[i]; f.def = FIGHTERS[f.kind]
        emit('pick', { id: i, kind: f.kind })
      }
      p.last = dir
      if (!p.ok && inputs[i].attackPress) { p.ok = true; set(f, 'win'); emit('picked', { id: i, kind: f.kind }) }
      else if (p.ok && inputs[i].powerPress && sim.over === 0) { p.ok = false; set(f, 'free'); emit('unpick', { id: i }) }
    })
    if (sim.picks.every((p) => p.ok)) { sim.over += DT; if (sim.over > 0.7) { sim.picks = null; newRound(false) } }
  }

  // 手機直接點角色卡挑選
  sim.choose = (id, kind) => {
    const f = sim.fighters[id]
    if (sim.phase !== 'select' || sim.picks[id].ok || kinds[id] === kind || !FIGHTERS[kind]) return
    kinds[id] = f.kind = kind
    f.def = FIGHTERS[kind]
    emit('pick', { id, kind })
  }
  sim.kinds = kinds
  sim.step = (raw) => {
    // 前一步的位置，供畫面插值
    for (const o of [...sim.fighters, ...sim.shots, ...(sim.bomb ? [sim.bomb] : [])]) { o.px = o.x; o.py = o.y }
    const inputs = raw.map((i) => ({ ...EMPTY, ...i }))
    sim.time += DT
    if (sim.phase === 'over') return
    if (sim.phase === 'select') { updateSelect(inputs); return }
    if (sim.phase === 'ready') {
      const before = Math.ceil(sim.ready / 0.7)
      sim.ready -= DT
      // 倒數時可以先按住方向或防禦
      sim.fighters.forEach((f, i) => { f.t += DT; f.lastX = Math.abs(inputs[i].x) > 0.3 ? Math.sign(inputs[i].x) : 0 })
      if (sim.ready <= 0) { sim.phase = 'fight'; emit('go') } else if (Math.ceil(sim.ready / 0.7) !== before) emit('count', { n: Math.ceil(sim.ready / 0.7) })
      return
    }
    if (sim.phase === 'fight') {
      if (sim.duel) { if (sim.freeze > 0) sim.freeze -= DT; else { updateDuel(inputs); if (!sim.duel) checkEnd() } return }
      sim.fighters.forEach((f, i) => readInput(f, inputs[i]))
      if (sim.cine) { sim.cine.t -= DT; if (sim.cine.t <= 0) sim.cine = null; keepBuffers(); return }
      if (sim.freeze > 0) { sim.freeze -= DT; keepBuffers(); return }
      if (!sim.sudden) sim.left = Math.max(0, sim.left - DT)
      sim.duelWait -= DT
      sim.fighters.forEach((f, i) => { if (!sim.cine) updateFighter(f, inputs[i]) })
      if (sim.cine) return
      separate()
      resolveHits()
      updateShots()
      updateBomb()
      updateItem()
      checkEnd()
      return
    }
    // KO 之後：讓倒下的動作演完
    if (sim.freeze > 0) { sim.freeze -= DT; return }
    sim.over += DT
    sim.fighters.forEach((f) => { f.buf = ''; updateFighter(f, EMPTY); if (f.hp > 0 && f.ground && f.state === 'free' && sim.over > 0.7 && f.id === sim.roundWinner) { set(f, 'win'); f.vx = 0; emit('cheer', { id: f.id }) } })
    if (sim.over >= 3) {
      if (Math.max(...sim.wins) >= RULES.wins) { sim.phase = 'over'; sim.winner = sim.wins[0] > sim.wins[1] ? 0 : 1; emit('over') } else { sim.round += 1; newRound(true) }
    }
  }
  // 停頓期間預先輸入不會過期
  function keepBuffers() { for (const f of sim.fighters) { if (f.buf) f.bufT += DT; f.guardT -= f.guardT < PARRY ? DT : 0 } }

  if (select) {
    sim.phase = 'select'
    sim.picks = [{ ok: false, last: 0 }, { ok: false, last: 0 }]
    sim.fighters = kinds.map((k, i) => makeFighter(i, k))
  } else newRound(false)
  return sim
}
