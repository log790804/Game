// 依模擬狀態挑選角色的動作格，並處理閃白、殘影與受擊抖動。
import { DASH, MOVES, SUPER } from '../sim'
import { createSway, reactFrame, spread, swingFrame } from '@/shared/pixel/swing'
import p1 from './p1.json'
import p2 from './p2.json'
import { assetUrl } from '@/utils/assetUrl'

const SHEETS = [p1, p2]
const TINT = ['#ff4a5a', '#3f9dff']
const LIGHT = ['#ffb070', '#8fe9ff']

const FIVE = new Set(['jab3', 'upper', 'smash', 'wave'])
// 衝刺斬與抓取沿用現有動作
const ALIAS = { dashHit: 'jab3', grab: 'jab2' }
// 招式各階段對應的格子；charged 是蓄力後放開，已經拉弓就跳過前兩格
function attackFrame(f, m, charged) {
  const { t } = f
  const move = ALIAS[f.move] ?? f.move
  if (move === 'spin') return [move, Math.floor(t * 60)]
  if (move === 'spike') return [move, t < m.start ? spread(t, 0, m.start, 0, 2) : 3 + (Math.floor(t * 20) % 2)]
  const off = m.start + Math.max(m.active, 0.08)
  return [move, swingFrame(t, m.start - 0.008, off, m.start + m.active + m.end, FIVE.has(move) ? 4 : 3, charged ? 2 : 0)]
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
  let was = ''
  let react = 9 // 中招後的真實秒數，頓幀時照樣前進
  let head = true
  let charged = false
  let out = 0 // 剛放開防禦
  let lying = false
  const sway = createSway()

  function choose(f, time, win) {
    const speed = Math.abs(f.vx)
    if (win) return ['win', Math.floor(time * 9)]
    switch (f.state) {
      case 'dash': return f.dashAir ? ['roll', Math.floor((f.t / DASH.airTime) * 12)] : id === 0 ? ['dash', Math.floor(time * 16)] : ['run', Math.floor(run)]
      // 抓住舉起，再順勢甩出去
      case 'throw': return f.t < 0.16 ? ['jab2', spread(f.t, 0, 0.16, 3, 5)] : ['chargeIn', f.t < 0.24 ? 0 : 1]
      case 'throwEnd': return f.aim === 'up' ? ['upper', spread(f.t, 0, 0.2, 4, 8)] : ['smash', spread(f.t, 0, 0.2, 4, 8)]
      case 'attack': return MOVES[f.move] ? attackFrame(f, MOVES[f.move], charged) : ['idle', 0]
      case 'land': return ['spike', spread(f.t, 0, MOVES.spike.end, 5, 7)]
      case 'charge': return f.t < 0.06 ? ['chargeIn', f.t < 0.03 ? 0 : 1] : ['charge', Math.floor(time * (10 + f.charge * 14))]
      case 'guard': return f.t < 0.05 ? ['guardIn', f.t < 0.025 ? 0 : 1] : ['guard', Math.floor(time * 5)]
      case 'hitstun': {
        // 被打飛：先折起身子，再翻轉飛出去
        if (f.launch > 13) return f.t < 0.1 ? ['launch', spread(f.t, 0.03, 0.1, 0, 2)] : ['fly', Math.floor((f.t - 0.1) * (24 + f.launch * 0.7))]
        return ['hurt', (head ? 0 : 5) + reactFrame(react, f.t, f.stun)]
      }
      case 'caught': return ['caught', Math.floor(time * 26)]
      case 'down': return ['down', f.t < 0.05 ? 0 : f.t < 0.14 ? 1 : f.t < 0.2 ? 2 : 3]
      case 'getup': return f.roll ? ['roll', Math.floor((f.t / 0.26) * 12) * f.roll * f.facing] : [lying ? 'stand' : 'land', spread(f.t, 0, 0.26, 0, 3)]
      case 'hang': return ['hang', Math.floor(time * 6)]
      case 'climb': return ['climb', spread(f.t, 0, 0.24, 0, 5)]
      case 'dizzy': return ['dizzy', Math.floor(time * 8)]
      case 'super':
        if (id === 0) return ['dash', Math.floor(time * 16)]
        return f.t < SUPER.beam.start ? ['cast', Math.floor(time * 14)] : f.t < SUPER.beam.start + 0.03 ? ['castOut', 0] : ['beam', Math.floor(time * 16)]
      case 'superHit': {
        const c = SUPER.rush
        return f.t > c.hits * c.gap ? ['finish', 0] : ['rush', 1 + (Math.floor((f.t * 2) / c.gap) % 10)]
      }
      case 'superEnd': return f.whiff ? ['land', 0] : ['finish', id === 0 ? (f.t < 0.03 ? 1 : f.t < 0.1 ? 2 : f.t < 0.22 ? 3 : 4) : f.t < 0.05 ? 0 : f.t < 0.09 ? 1 : f.t < 0.22 ? 2 : 3]
      default:
    }
    if (f.state === 'perch') return ['idle', Math.floor(time * 8)]
    if (!f.ground) {
      if (f.vy > 0 && flipT < 0.36) return ['flip', Math.floor((flipT / 0.36) * 12)]
      return f.vy > 0 ? ['jump', f.vy > 13 ? 0 : f.vy > 8 ? 1 : f.vy > 3 ? 2 : 3] : ['fall', Math.floor(time * 11)]
    }
    if (out > 0) return ['guardIn', out > 0.035 ? 1 : 0]
    if (speed > 0.9) return ['run', Math.floor(run)]
    if (landT > 0) return ['land', spread(0.14 - landT, 0, 0.14, 0, 3)]
    if (f.ground.half - Math.abs(f.x - f.ground.x) < 0.3) return ['teeter', Math.floor(time * 9)]
    return ['idle', Math.floor(time * (f.damage > 90 ? 12 : 8))]
  }

  const api = {
    body,
    hit(k) { flash = 1; squashV -= 3 + k * 5 },
    // 中招：往受力方向甩，挑選打頭或打肚子的動作
    react({ dir = 1, k = 0.3, high = true } = {}) { react = 0; head = high; sway.push(dir * (2.4 + k * 4)) },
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
      run += speed * dt * 5 * (f.vx * f.facing < 0 ? -1 : 1)
      landT -= dt
      flipT += dt
      out -= dt
      react += frozen ? dt / 0.35 : dt
      if (f.state !== was) {
        charged = was === 'charge' && f.state === 'attack'
        lying = was === 'down'
        if (was === 'guard' && f.state === 'free') out = 0.07
        was = f.state
      }
      const lean = sway.step(dt)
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
      const jitter = frozen && (f.state === 'hitstun' || f.state === 'caught') ? Math.sin(performance.now() * 0.19) * 0.085 : 0
      body.u.rot.value = ['hitstun', 'guard', 'dizzy', 'free'].includes(f.state) && !(f.launch > 13) ? -lean : 0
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
      const quick = super_ || f.state === 'dash' || (f.state === 'attack' && ['smash', 'spike', 'jab3', 'dashHit'].includes(f.move)) || (f.state === 'hitstun' && f.launch > 16) || (f.state === 'getup' && f.roll) || f.fast
      if (quick && ghostT <= 0 && !frozen && dt > 0) { ghostT = 0.035; api.ghost(f.state === 'hitstun' ? '#ffffff' : TINT[id]) }
    }
  }
  return api
}
