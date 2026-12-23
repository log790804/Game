// 依模擬狀態挑選角色的動作格，並處理閃白、殘影與受擊抖動。
import { MOVES, SUPER } from '../sim'
import p1 from './p1.json'
import p2 from './p2.json'
import { assetUrl } from '@/utils/assetUrl'

const SHEETS = [p1, p2]
const TINT = ['#ff4a5a', '#3f9dff']
const LIGHT = ['#ffb070', '#8fe9ff']

// 招式各階段對應的格子：[起手, 揮出, 停住, 收招…]
function attackFrame(f, m) {
  const t = f.t
  const hit = m.start
  const off = m.start + m.active
  if (f.move === 'spin') return ['spin', Math.floor(t * 32)]
  if (f.move === 'spike') return t < hit ? ['spike', 0] : ['spike', 1 + (Math.floor(t * 20) % 2)]
  if (f.move === 'wave') return ['wave', t < 0.11 ? 0 : t < hit ? 1 : t < hit + 0.12 ? 2 : t < hit + 0.19 ? 3 : 4]
  if (t < hit) return [f.move, 0]
  if (t < hit + 0.035) return [f.move, 1]
  if (f.move === 'jab1' || f.move === 'jab2') return [f.move, t < off + m.end * 0.45 ? 2 : 3]
  return [f.move, t < off ? 2 : t < off + m.end * 0.55 ? 3 : 4]
}

export function createFighter(kit, stage, id) {
  const base = `/assets/G19/pixel/p${id + 1}.png`
  const sheet = kit.sheet(assetUrl(base), SHEETS[id])
  const ghosts = Array.from({ length: 6 }, () => {
    const s = kit.sprite(sheet, { z: 18, lit: false }).show(false)
    return { s, life: 0 }
  })
  const body = kit.sprite(sheet, { z: 20 + id })
  let ghostAt = 0
  let ghostT = 0
  let run = 0
  let flash = 0
  let squash = 0
  let squashV = 0
  let landT = 0
  let flipT = 9
  let drop = 0

  function choose(f, time, win) {
    const speed = Math.abs(f.vx)
    if (win) return ['win', Math.floor(time * 9)]
    switch (f.state) {
      case 'attack': return MOVES[f.move] ? attackFrame(f, MOVES[f.move]) : ['idle', 0]
      case 'land': return ['spike', f.t < 0.14 ? 3 : 4]
      case 'charge': return ['charge', Math.floor(time * (10 + f.charge * 14))]
      case 'guard': return ['guard', Math.floor(time * 5)]
      case 'hitstun': {
        if (f.launch > 13) return ['fly', Math.floor(f.t * (12 + f.launch * 0.35)) + (f.hurtBy === 'upper' ? 1 : 0)]
        const gut = f.hurtBy === 'jab2' || f.hurtBy === 'wave' ? 2 : 0
        return ['hurt', gut + (f.t < 0.13 ? 0 : 1)]
      }
      case 'caught': return ['caught', Math.floor(time * 16)]
      case 'down': return ['down', f.t < 0.09 ? 0 : 1]
      case 'getup': return f.roll ? ['roll', Math.floor((f.t / 0.26) * 6) * f.roll * f.facing] : ['land', f.t < 0.13 ? 0 : 1]
      case 'hang': return ['hang', Math.floor(time * 6)]
      case 'climb': return ['climb', Math.min(2, Math.floor((f.t / 0.24) * 3))]
      case 'dizzy': return ['dizzy', Math.floor(time * 8)]
      case 'super':
        if (id === 0) return ['dash', Math.floor(time * 16)]
        return f.t < SUPER.beam.start ? ['cast', Math.floor(time * 14)] : ['beam', Math.floor(time * 16)]
      case 'superHit': {
        const c = SUPER.rush
        return f.t > c.hits * c.gap ? ['finish', 0] : ['rush', 1 + (Math.floor(f.t / c.gap) % 5)]
      }
      case 'superEnd': return f.whiff ? ['land', 0] : ['finish', id === 0 ? (f.t < 0.09 ? 1 : 2) : f.t < 0.1 ? 0 : 1]
      default:
    }
    if (f.state === 'perch') return ['idle', Math.floor(time * 8)]
    if (!f.ground) {
      if (f.vy > 0 && flipT < 0.36) return ['flip', Math.floor((flipT / 0.36) * 6)]
      return f.vy > 5 ? ['jump', 0] : f.vy > 0 ? ['jump', 1] : ['fall', Math.floor(time * 11)]
    }
    if (speed > 0.9) return ['run', Math.floor(run)]
    if (landT > 0) return ['land', landT > 0.07 ? 0 : 1]
    if (f.ground.half - Math.abs(f.x - f.ground.x) < 0.3) return ['teeter', Math.floor(time * 9)]
    return ['idle', Math.floor(time * (f.damage > 90 ? 12 : 8))]
  }

  const api = {
    body,
    hit(k) { flash = 1; squashV -= 3 + k * 5 },
    impulse(v) { squashV += v },
    land() { landT = 0.14 },
    flip() { flipT = 0 },
    // 留下殘影
    ghost(color, life = 0.22) {
      const g = ghosts[ghostAt]
      ghostAt = (ghostAt + 1) % ghosts.length
      g.s.copy(body).show(true).flash(color, 0.85)
      g.life = g.max = life
    },
    update(f, dt, time, alpha, { win = false, frozen = false } = {}) {
      for (const g of ghosts) {
        if (g.life <= 0) continue
        g.life -= dt
        g.s.u.alpha.value = Math.max(0, (g.life / g.max) * 0.75)
        if (g.life <= 0) g.s.show(false)
      }
      const alive = !f.out && f.respawn <= 0
      body.show(alive && !(f.invul > 0 && f.state !== 'perch' && Math.sin(time * 40) > 0.3))
      if (!alive) return
      const speed = Math.abs(f.vx)
      run += speed * dt * 2.5 * (f.vx * f.facing < 0 ? -1 : 1)
      landT -= dt
      flipT += dt
      flash = Math.max(0, flash - (frozen ? dt / 0.35 : dt) * 8)
      for (let left = dt; left > 1e-6; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120)
        squashV += (-squash * 500 - squashV * 24) * h
        squash += squashV * h
      }
      const sq = Math.max(0.78, Math.min(1.25, 1 + squash))
      body.u.scale.value.set(1 / Math.sqrt(sq), sq)
      const [name, i] = choose(f, time, win)
      body.frame(name, i)
      body.u.flip.value = f.facing
      // 頓幀時被打的人高頻抖動
      const jitter = frozen && (f.state === 'hitstun' || f.state === 'caught') ? (Math.floor(time * 70) % 2 ? 0.08 : -0.08) : 0
      const want = f.state === 'hang' ? -0.42 : f.state === 'climb' ? -0.2 : 0
      drop += (want - drop) * (1 - Math.exp(-30 * dt))
      body.at(f.px + (f.x - f.px) * alpha + jitter, f.py + (f.y - f.py) * alpha + drop)

      // 閃白、蓄力與能量滿的脈動
      const super_ = f.state === 'super' || f.state === 'superHit'
      const charge = f.state === 'charge' ? f.charge * (0.18 + 0.2 * (Math.floor(time * 18) % 2)) : 0
      if (flash > 0.05) body.flash(flash > 0.62 ? '#ffffff' : '#ff3a3a', flash > 0.62 ? 0.8 : flash * 0.9)
      else if (super_) body.flash(LIGHT[id], 0.05 + 0.13 * (Math.floor(time * 20) % 2))
      else body.flash('#ffe27a', charge)
      const full = f.gauge >= 100 || f.glove > 0 || super_
      body.edge(super_ ? '#ffffff' : f.glove > 0 ? '#ffd45a' : LIGHT[id], full ? 0.55 + 0.45 * Math.sin(time * 12) : 0)
      // 高速移動與必殺技留下殘影
      ghostT -= dt
      const quick = super_ || (f.state === 'attack' && ['smash', 'spike', 'jab3'].includes(f.move)) || (f.state === 'hitstun' && f.launch > 16) || (f.state === 'getup' && f.roll) || f.fast
      if (quick && ghostT <= 0 && !frozen && dt > 0) { ghostT = 0.035; api.ghost(f.state === 'hitstun' ? '#ffffff' : TINT[id]) }
    }
  }
  return api
}
