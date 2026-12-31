// 角色的畫面：動作格由 pose.js 挑選，這裡處理閃白、殘影、壓縮回彈與受擊抖動。
import { createSway } from '@/shared/pixel/swing'
import { createFeel, frameOf } from './pose'
import p1 from './p1.json'
import p2 from './p2.json'
import { assetUrl } from '@/utils/assetUrl'

const SHEETS = [p1, p2]
const TINT = ['#ff4a5a', '#3f9dff']
const LIGHT = ['#ffb070', '#8fe9ff']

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
  let flash = 0
  let squash = 0
  let squashV = 0
  let drop = 0
  const feel = createFeel()
  const sway = createSway()

  const api = {
    body,
    hit(k) { flash = 1; squashV -= 3 + k * 5 },
    // 中招：往受力方向甩，挑選打頭或打肚子的動作
    react({ dir = 1, k = 0.3, high = true } = {}) { feel.react = 0; feel.head = high; sway.push(dir * (2.4 + k * 4)) },
    impulse(v) { squashV += v },
    land() { feel.land = 0 },
    flip() { feel.flip = 0 },
    block() { feel.block = 0 },
    parry() { feel.parry = 0 },
    // 留下殘影
    ghost(color, life = 0.22) {
      const g = ghosts[ghostAt]
      ghostAt = (ghostAt + 1) % ghosts.length
      g.s.copy(body).show(true).flash(color, 0.85)
      g.life = g.max = life
    },
    update(f, dt, time, alpha, { win = false, frozen = false, cine = false } = {}) {
      for (const g of ghosts) {
        if (g.life <= 0) continue
        g.life -= dt
        g.s.u.alpha.value = Math.max(0, (g.life / g.max) * 0.75)
        if (g.life <= 0) g.s.show(false)
      }
      const alive = !f.out && f.respawn <= 0
      body.show(alive && !(f.invul > 0 && f.state !== 'perch' && Math.sin(time * 40) > 0.3))
      if (!alive) return
      feel.step(f, dt, frozen)
      const lean = sway.step(dt)
      flash = Math.max(0, flash - (frozen ? dt / 0.35 : dt) * 8)
      for (let left = dt; left > 1e-6; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120)
        squashV += (-squash * 500 - squashV * 24) * h
        squash += squashV * h
      }
      const sq = Math.max(0.78, Math.min(1.25, 1 + squash))
      body.u.scale.value.set(1 / Math.sqrt(sq), sq)
      const [name, i] = frameOf(f, time, feel, { win, cine })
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
      const quick = super_ || f.state === 'dash' || (f.state === 'attack' && (feel.from || ['smash', 'spike', 'spin', 'upper', 'jab3', 'dashHit'].includes(f.move))) || (f.state === 'hitstun' && f.launch > 16) || (f.state === 'getup' && f.roll) || f.fast
      if (quick && ghostT <= 0 && !frozen && dt > 0) { ghostT = 0.035; api.ghost(f.state === 'hitstun' ? '#ffffff' : TINT[id]) }
    }
  }
  return api
}
