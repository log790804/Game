// 雙人排球的規則：左右各一人、中間一張網，球落在哪一邊，另一邊就得分。
// 純 JavaScript，不碰畫面，固定每步 1/120 秒。單位約等於公尺，x 向右、y 向上，沙地 y = 0。
// 操作只有方向鍵加一顆攻擊鍵：身體碰到球會自動頂起來，空中按攻擊是殺球，地面按攻擊是撲球救球。
import { approach, BUFFER, clamp, createCore, DT, gain } from '../../shared/arcade/core.js'

export { DT }

export const RULES = {
  target: 7, // 先得幾分
  cap: 10, // 平分後要領先 2 分，最多打到幾分
  touches: 5 // 同一邊連續碰球上限，再碰就失分
}
export const COURT = 7.8 // 半場寬，兩側是會反彈的竹牆
export const NET = 2.55 // 網高
export const NET_R = 0.09
export const BALL_R = 0.5
export const BALL_G = 20
export const SERVE_X = 4.4
export const SERVE_Y = 7.6

const RUN = 6.4
const JUMP = 12.6
const GRAVITY = 24
const FALL_MORE = 16 // 按住下會快速落地
const CEIL = 11
// again：揮空後多久可以再揮一次。hold：按住不放時，姿勢最多維持多久等球來
const SPIKE = { from: 0.03, to: 0.34, end: 0.42, hold: 0.8, again: 0.32 }
const BLOCK = { from: 0.03, to: 0.36, end: 0.46, hold: 1 }
const SET = { from: 0, to: 0.24, end: 0.32, hold: 0.8, perfect: 0.18 }
const DIVE = { to: 0.46, end: 0.74, cancel: 0.58, v: 10.5 }
const CRISP = 1.12 // 打在甜蜜點的球速倍率
const SERVE_WAIT = 0.9
const { abs, hypot, max, min, sign, sqrt } = Math

const newStats = () => ({ spikes: 0, aces: 0, blocks: 0, perfect: 0, dives: 0, supers: 0, crisp: 0 })

function newPlayer(id) {
  const dir = id === 0 ? 1 : -1
  return {
    id, dir, x: -dir * SERVE_X, y: 0, px: -dir * SERVE_X, py: 0, vx: 0, vy: 0, face: dir, ground: true,
    state: 'free', t: 0, // free | spike | block | set | dive | stun
    aim: '', lifted: false, holding: false, easy: false, sweet: false, dodge: 0, stunFor: 0, cool: 0, hitCd: 0, buf: { jump: 0, attack: 0 },
    gauge: 0, armed: false, score: 0, streak: 0, stats: newStats()
  }
}

// 殺球方向：依按住的方向鍵決定。forward 是朝對手場地
export function spikeVector(aim) {
  switch (aim) {
    case 'down': return [9.5, -14.5]
    case 'downForward': return [17, -11]
    case 'up': return [7.5, 11]
    case 'upForward': return [13.5, 7]
    case 'forward': return [19, -1.5]
    default: return [13, -6]
  }
}

// 殺球的實際速度。離網遠或打點低時自動抬高到剛好過網；直接往下打（down）修正較少，要在網前跳得夠高才會過
export function spikeVelocity(b, dir, aim, big = false, crisp = false) {
  const k = big ? 1.32 : crisp ? CRISP : 1
  const [vx, base] = spikeVector(aim).map((v) => v * k)
  const gap = -b.x * dir
  if (gap <= 0.2) return [dir * vx, base]
  const t = gap / vx
  const need = (NET + BALL_R + 0.35 - b.y) / t + (BALL_G * t) / 2
  return [dir * vx, need > base ? Math.min(need, base + (aim === 'down' ? 7 : 17)) : base]
}

const aimOf = (p, inp) => {
  const f = abs(inp.x) > 0.3 // 左右都算平射，不用分前後
  if (inp.down || inp.y < -0.3) return f ? 'downForward' : 'down'
  // 起跳時按著的「上」不算方向，放開再按才是高吊
  if (p.lifted && (inp.jump || inp.y > 0.3)) return f ? 'upForward' : 'up'
  return f ? 'forward' : ''
}

// 球的物理：重力、竹牆、球網。回傳碰到什麼，電腦對手預測落點時也用同一份
export function moveBall(b, dt) {
  b.vy -= BALL_G * dt
  b.x += b.vx * dt
  b.y += b.vy * dt
  let hit = ''
  const edge = COURT - BALL_R
  if (abs(b.x) > edge) {
    b.x = sign(b.x) * edge
    if (b.vx * b.x > 0) { b.vx *= -0.92; hit = 'wall' }
  }
  if (b.y > CEIL && b.vy > 0) b.vy *= -0.5
  const ny = clamp(b.y, 0, NET)
  const d = hypot(b.x, b.y - ny)
  const reach = BALL_R + NET_R
  if (d < reach) {
    const nx = d > 1e-6 ? b.x / d : sign(-b.vx) || 1
    const nn = d > 1e-6 ? (b.y - ny) / d : 0
    b.x = nx * reach
    b.y = ny + nn * reach
    const v = b.vx * nx + b.vy * nn
    if (v < 0) {
      const top = nn > 0.35
      b.vx -= (top ? 1.72 : 1.45) * v * nx
      b.vy -= (top ? 1.72 : 1.45) * v * nn
      // 剛好停在網子正上方時往一邊滑下去
      if (top && abs(b.vx) < 0.8) b.vx = 0.8 * (sign(b.vx) || sign(b.x) || 1)
      hit = top ? 'tape' : 'net'
    }
  }
  return hit
}

// 球接下來會落在哪裡，給畫面標示落點用
export function landing(ball) {
  const b = { x: ball.x, y: ball.y, vx: ball.vx, vy: ball.vy }
  for (let i = 0; i < 300 && b.y > BALL_R; i += 1) moveBall(b, 1 / 60)
  return b.x
}

// 球落地前會不會經過這個人身邊：會的話站著接就好，不用撲
function comesTo(p, ball) {
  const b = { x: ball.x, y: ball.y, vx: ball.vx, vy: ball.vy }
  for (let i = 0; i < 200 && b.y > BALL_R; i += 1) {
    if (abs(b.x - p.x) < 1.1 && b.y < 2.9) return true
    moveBall(b, 1 / 60)
  }
  return abs(b.x - p.x) < 1.1
}

export function createSim({ seed = 1, target = RULES.target } = {}) {
  const sim = createCore({ seed }, {
    players: [newPlayer(0), newPlayer(1)],
    ball: { x: -SERVE_X, y: SERVE_Y, px: -SERVE_X, py: SERVE_Y, vx: 0, vy: 0, kind: 'free', by: -1, spin: 0 },
    mode: 'serve', // serve | rally | dead
    wait: SERVE_WAIT, server: 0, touches: 0, side: -1, rally: 0, slow: 1, pace: 1, best: 0, target // slow：新手輔助時放慢球速
  })
  const { players, ball, emit } = sim
  const other = (p) => players[1 - p.id]
  const setState = (p, state) => { p.state = state; p.t = 0 }
  sim.moving = () => [...players, ball]
  sim.matchPoint = (p) => {
    const next = p.score + 1
    return next >= sim.target && (next - other(p).score >= 2 || next >= RULES.cap)
  }

  function serve(id) {
    sim.server = id
    sim.mode = 'serve'
    sim.wait = SERVE_WAIT
    sim.touches = 0
    sim.side = -1
    sim.rally = 0
    sim.pace = sim.slow
    Object.assign(ball, { x: -players[id].dir * SERVE_X, y: SERVE_Y, vx: 0, vy: 0, kind: 'free', by: -1 })
    ball.px = ball.x
    ball.py = ball.y
    emit('serve', { id, x: ball.x, y: ball.y, point: players.map((p) => sim.matchPoint(p)) })
  }

  function stun(p, seconds, vx = 0, vy = 0) {
    setState(p, 'stun')
    p.stunFor = seconds
    p.vx = vx
    if (vy) { p.vy = vy; p.ground = false }
  }

  // 記錄一次碰球。同一邊碰太多次就失分，回傳 false
  function touch(p) {
    if (sim.side !== p.id) { sim.side = p.id; sim.touches = 0 }
    sim.touches += 1
    sim.rally += 1
    sim.best = max(sim.best, sim.rally)
    sim.pace = sim.slow * (1 + min(0.4, sim.rally * 0.014))
    p.cool = 0.2
    if (sim.touches <= RULES.touches) return true
    emit('fault', { id: p.id, x: ball.x, y: ball.y })
    point(other(p), 'fault')
    return false
  }

  function point(p, how) {
    if (sim.mode !== 'rally') return
    const o = other(p)
    p.score += 1
    p.streak += 1
    o.streak = 0
    gain(sim, p, 6)
    gain(sim, o, 16) // 失分的人累積更多，落後也有機會追上
    if (how === 'spike' || how === 'super') p.stats.aces += 1
    sim.mode = 'dead'
    sim.wait = 1.5
    const won = p.score >= sim.target && (p.score - o.score >= 2 || p.score >= RULES.cap)
    sim.last = won ? p.id : -1
    emit('point', { id: p.id, how, x: ball.x, y: ball.y, streak: p.streak, rally: sim.rally, won })
    sim.server = p.id
  }

  // 這一下是不是該過網了：不用另外學怎麼把球送過去
  const last = () => sim.touches >= RULES.touches - 1
  const live = () => sim.mode === 'rally' || (sim.mode === 'serve' && sim.wait <= 0)

  // ───── 主動擊球 ─────

  const inReach = (p, rx, lo, hi) => abs(ball.x - p.x - p.dir * 0.2) < rx && ball.y > p.y + lo && ball.y < p.y + hi

  function doSpike(p) {
    // 打到對手殺過來的球就是攔網，直接打回去
    if (ball.by === 1 - p.id && ball.kind !== 'free') { doBlock(p); return }
    if (!touch(p)) return
    const big = p.armed
    // 甜蜜點：剛按下就在頭頂前方的最高處打到，球速更快
    const crisp = p.easy ? !big && !p.aim.startsWith('up') && p.sweet : !big && !p.aim.startsWith('up') && p.t <= 0.12 && abs(ball.x - p.x - p.dir * 0.35) < 0.6 && ball.y > p.y + 1.9 && ball.y < p.y + 2.95
    ;[ball.vx, ball.vy] = spikeVelocity(ball, p.dir, p.aim, big, crisp)
    ball.kind = big ? 'super' : p.aim.startsWith('up') ? 'free' : 'smash'
    ball.by = p.id
    p.hitCd = 0.25
    p.stats.spikes += 1
    if (big) {
      p.armed = false
      p.stats.supers += 1
      sim.hitstop(0.55)
    } else {
      if (crisp) p.stats.crisp += 1
      gain(sim, p, crisp ? 7 : 5)
      sim.hitstop(crisp ? 0.065 : ball.kind === 'smash' ? 0.035 : 0)
    }
    emit('spike', { id: p.id, big, crisp, aim: p.aim, soft: ball.kind === 'free', x: ball.x, y: ball.y, vx: ball.vx, vy: ball.vy })
  }

  function doBlock(p) {
    if (!touch(p)) return
    const was = ball.kind
    ball.vx = p.dir * clamp(abs(ball.vx) * 0.85, 9, 17)
    ball.vy = -7
    ball.kind = 'smash'
    ball.by = p.id
    p.stats.blocks += 1
    gain(sim, p, was === 'super' ? 30 : 16)
    sim.hitstop(was === 'super' ? 0.16 : 0.09)
    p.hitCd = 0.3
    emit('block', { id: p.id, big: was === 'super', x: ball.x, y: ball.y })
  }

  // 球就在身邊時按攻擊：把球穩穩托高，下一拍接著殺
  function doSet(p) {
    const hot = ball.by === 1 - p.id && (ball.kind === 'smash' || ball.kind === 'super')
    const perfect = hot && p.t <= (p.easy ? 0.24 : SET.perfect)
    const big = ball.kind === 'super'
    if (!touch(p)) return
    const over = last()
    const vy = 14.4
    const fly = (vy + sqrt(max(0, vy * vy + 2 * BALL_G * (ball.y - 3.4)))) / BALL_G
    const land = over ? p.dir * 4.6 : p.x + p.dir * min(1.3, max(0, abs(p.x) - 1.1))
    ball.vx = (land - ball.x) / (over ? fly + 0.2 : fly)
    ball.vy = vy
    ball.kind = 'free'
    ball.by = p.id
    p.hitCd = 0.3
    if (perfect) {
      p.stats.perfect += 1
      gain(sim, p, big ? 30 : 16)
      sim.hitstop(big ? 0.14 : 0.07)
    } else gain(sim, p, 2)
    emit('set', { id: p.id, perfect, big, over, x: ball.x, y: ball.y })
  }

  // 用身體硬接必殺球：人被轟飛，球往後彈
  function blast(p) {
    ball.vx = -p.dir * (3 + sim.rnd() * 3)
    ball.vy = 11
    ball.kind = 'free'
    stun(p, 0.75, -p.dir * 7, 5)
    sim.hitstop(0.1)
    emit('blast', { id: p.id, x: ball.x, y: ball.y })
  }

  function doDive(p) {
    if (!touch(p)) return
    const over = last()
    ball.vx = over ? (p.dir * 4 - ball.x) / 1.65 : clamp((p.dir * -SERVE_X * 0.62 - ball.x) * 0.75, -4.5, 4.5)
    ball.vy = over ? 16 : 13.6
    ball.kind = 'free'
    ball.by = p.id
    p.hitCd = 0.4
    p.stats.dives += 1
    gain(sim, p, 9)
    sim.hitstop(0.04)
    emit('save', { id: p.id, x: ball.x, y: ball.y })
  }

  // 身體碰到球：依碰到的位置把球頂起來
  function bump(p) {
    const ny = clamp(ball.y, p.y + 0.5, p.y + 1.75)
    const dx = ball.x - p.x
    if (hypot(dx, ball.y - ny) > 0.44 + BALL_R) return
    const kind = ball.kind
    if (!touch(p)) return
    const hot = kind === 'smash' && ball.by !== p.id
    ball.by = p.id
    if (kind === 'super' && p.state !== 'stun') { blast(p); return }
    ball.vx = clamp((dx / 0.94) * (hot ? 8.5 : 6.5) + p.vx * 0.3 + (abs(dx) < 0.12 ? p.dir * 1.2 : 0), -9, 9)
    ball.vy = hot ? 11.6 : 13.2
    // 快碰到上限就自動把球頂過網
    if (last()) {
      ball.vy = 15.5
      ball.vx = (p.dir * 4 - ball.x) / 1.6
    }
    ball.kind = 'free'
    gain(sim, p, 2)
    if (hot) sim.hitstop(0.04)
    emit('bump', { id: p.id, hot, x: ball.x, y: ball.y })
  }

  // ───── 角色 ─────

  function stepPlayer(p, inp) {
    p.t += DT
    p.cool = max(0, p.cool - DT)
    p.hitCd = max(0, p.hitCd - DT)
    for (const k of ['jump', 'attack']) p.buf[k] = inp[`${k}Press`] ? BUFFER : max(0, p.buf[k] - DT)
    // 能量滿了自動蓄勢，下一次殺球就是必殺
    if (p.gauge >= 100 && !p.armed && p.state !== 'stun' && sim.mode !== 'dead') {
      p.gauge = 0
      p.armed = true
      emit('arm', { id: p.id, x: p.x, y: p.y })
    }
    const dead = sim.mode === 'dead'
    const move = abs(inp.x) > 0.25 ? sign(inp.x) : 0
    if (!p.ground && !inp.jump && inp.y <= 0.3) p.lifted = true
    p.holding = !!inp.attack

    if (p.state === 'stun') {
      p.vx = approach(p.vx, 0, (p.ground ? 16 : 3) * DT)
      if (p.t >= p.stunFor && p.ground) setState(p, 'free')
    } else if (p.state === 'dive') {
      p.vx = p.t < DIVE.to ? p.dodge * DIVE.v * (1 - (p.t / DIVE.to) * 0.55) : approach(p.vx, 0, 40 * DT)
      // 滑行結束後，移動或跳躍可以提早起身
      if (p.t >= DIVE.end || (p.t >= DIVE.cancel && (move || p.buf.jump > 0))) setState(p, 'free')
    } else {
      const slow = p.state === 'set' ? 0.5 : 1
      p.vx = approach(p.vx, (inp.glide ?? move * RUN) * slow, (p.ground ? 90 : 46) * DT)
      // 托球時自己往球的方向墊一小步
      const off = ball.x - p.x - p.dir * 0.2
      if (p.state === 'set' && !move && live() && abs(off) < 2 && ball.y < 5) p.vx = approach(p.vx, clamp(off * 5, -2.6, 2.6), 60 * DT)
      if (p.state === 'spike' && p.t >= SPIKE.again && p.buf.attack > 0) setState(p, 'free')
      const hold = p.holding && p.hitCd <= 0
      // 開輔助時，殺球按早了會一直等到球進來
      const end = { spike: p.easy && p.hitCd <= 0 ? 9 : hold ? SPIKE.hold : SPIKE.end, block: hold ? BLOCK.hold : BLOCK.end, set: hold ? SET.hold : SET.end }[p.state]
      if (end && p.t >= end) setState(p, 'free')
      if (p.ground && p.state === 'spike') setState(p, 'free')
      if (p.ground && p.state === 'block') setState(p, 'free')

      if (p.buf.jump > 0 && p.ground && (p.state === 'free' || p.state === 'set') && !dead) {
        p.buf.jump = 0
        p.ground = false
        p.lifted = false
        p.vy = JUMP
        setState(p, 'free')
        emit('jump', { id: p.id, x: p.x })
      }
      if (p.state === 'free' && !dead) {
        if (p.buf.attack > 0) {
          if (!p.ground) {
            p.buf.attack = 0
            p.aim = aimOf(p, inp)
            // 球還在對手那邊時，在網前伸手等著攔；球在自己這邊就揮下去
            const wall = abs(p.x) < 3 && ball.x * p.dir > 0
            setState(p, wall ? 'block' : 'spike')
            emit(wall ? 'reach' : 'swing', { id: p.id, x: p.x, y: p.y })
          } else {
            // 按左右就往那邊撲；沒按方向時，球會到身邊就站著接，否則朝球撲
            const dx = ball.x - p.x
            p.buf.attack = 0
            if (!move && comesTo(p, ball)) { setState(p, 'set'); emit('ready', { id: p.id }) } else {
              p.dodge = move || sign(dx) || p.dir
              setState(p, 'dive')
              emit('dive', { id: p.id, x: p.x, dir: p.dodge })
            }
          }
        }
      }
      // 殺球前還可以改方向
      if (p.state === 'spike' || p.state === 'block') p.aim = aimOf(p, inp)
    }

    if (!p.ground) {
      p.vy -= (GRAVITY + (inp.down && p.vy < 4 && p.state === 'free' ? FALL_MORE : 0)) * DT
      p.y += p.vy * DT
      if (p.y <= 0) {
        emit('land', { id: p.id, x: p.x, v: -p.vy })
        p.y = 0
        p.vy = 0
        p.ground = true
      }
    }
    p.x += p.vx * DT
    // 不能越過球網，也不能走出竹牆
    const a = 0.55
    const b = COURT - 0.45
    p.x = p.id === 0 ? clamp(p.x, -b, -a) : clamp(p.x, a, b)
    p.face = p.state === 'dive' ? p.dodge : p.dir

    if (!live()) return
    if (p.hitCd <= 0) {
      if (p.state === 'spike' && p.t >= SPIKE.from && (p.t <= SPIKE.to || p.holding || p.easy) && inReach(p, 1.25, 0.7, 3.35)) { doSpike(p); return }
      if (p.state === 'block' && p.t >= BLOCK.from && (p.t <= BLOCK.to || p.holding) && inReach(p, 1.05, 0.9, 3.4)) { doSpike(p); return }
      if (p.state === 'set' && p.t >= SET.from && (p.t <= SET.to || p.holding) && inReach(p, 1.2, -0.2, 2.9)) { doSet(p); return }
      if (p.state === 'dive' && p.t <= DIVE.to + 0.08 && abs(ball.x - p.x - p.dodge * 0.55) < 1.45 && ball.y < p.y + 1.5) { doDive(p); return }
    }
    if (p.cool <= 0 && p.hitCd <= 0 && p.state !== 'dive') bump(p)
  }

  function stepBall() {
    if (sim.mode === 'serve') {
      sim.wait -= DT
      if (sim.wait > 0) return
      sim.mode = 'rally'
      emit('drop', { id: sim.server })
    }
    const vx = ball.vx
    const hit = moveBall(ball, DT * sim.pace)
    if (hit && sim.mode === 'rally') {
      const v = hypot(vx, ball.vy)
      emit(hit, { x: ball.x, y: ball.y, v })
      if (hit !== 'wall' && ball.kind !== 'free') ball.kind = 'free'
    }
    if (sim.side >= 0 && sign(ball.x) === players[1 - sim.side].dir * -1 && abs(ball.x) > BALL_R) {
      sim.side = -1 // 過網後重新計算碰球次數
      sim.touches = 0
    }
    if (ball.y > BALL_R) return
    ball.y = BALL_R
    if (sim.mode === 'rally') {
      const owner = ball.x < 0 ? players[1] : players[0]
      const mine = ball.by === owner.id
      const how = mine && ball.kind === 'super' ? 'super' : mine && ball.kind === 'smash' ? 'spike' : ball.by === 1 - owner.id ? 'error' : 'drop'
      sim.hitstop(how === 'super' ? 0.22 : how === 'spike' ? 0.12 : 0.05)
      point(owner, how)
    }
    ball.vy = abs(ball.vy) * 0.42
    ball.vx *= 0.6
    if (ball.vy < 1.2) ball.vy = 0
    ball.kind = 'free'
  }

  // 只有一顆攻擊鍵；手把或舊習慣按到第二顆也算攻擊
  const one = (o) => (o.power || o.powerPress ? { ...o, attack: o.attack || o.power, attackPress: o.attackPress || o.powerPress } : o)
  sim.update = (inputs) => {
    players.forEach((p, i) => stepPlayer(p, one(inputs[i])))
    stepBall()
    if (sim.mode !== 'dead') return
    sim.wait -= DT
    if (sim.wait > 0) return
    if (sim.last >= 0) sim.finish(sim.last)
    else serve(sim.server)
  }
  // 結束後讓跳在空中的人落地
  sim.after = () => {
    for (const p of players) {
      if (p.ground) continue
      p.vy -= GRAVITY * DT
      p.y = max(0, p.y + p.vy * DT)
      if (p.y === 0) p.ground = true
    }
  }
  return sim
}
