// 依模擬狀態挑選角色的動作格（三個方向，左邊用右邊翻面），並處理閃白、殘影與擠壓。
import p1 from './p1.json'
import p2 from './p2.json'
import { assetUrl } from '@/utils/assetUrl'
import { RULES } from '../sim'
import { createSway, reactFrame, spread } from '@/shared/pixel/swing'

const SHEETS = [p1, p2]
export const TINT = ['#ff4a5a', '#3f9dff']
export const LIGHT = ['#ffb070', '#8fe9ff']
const SIDE = { right: 'r', left: 'r', up: 'u', down: 'd' }

export function createHero(kit, stage, id) {
  const sheet = kit.sheet(assetUrl(`/assets/G17/pixel/p${id + 1}.png`), SHEETS[id])
  const ghosts = Array.from({ length: 7 }, () => ({ s: kit.sprite(sheet, { z: 90, lit: false }).show(false), life: 0, max: 1 }))
  const body = kit.sprite(sheet, { z: 100 })
  let ghostAt = 0
  let ghostT = 0
  let run = 0
  let flash = 0
  let squash = 0
  let squashV = 0
  let react = 9
  const sway = createSway({ max: 0.3 })

  function choose(p, time) {
    const d = SIDE[p.dir]
    switch (p.state) {
      case 'slash': return [`slash-${d}`, p.t < RULES.slash.start ? spread(p.t, 0, RULES.slash.start, 0, 2) : p.t < 0.11 ? 3 : p.t < 0.2 ? 4 : spread(p.t, 0.2, 0.34, 5, 7)]
      case 'stun': return p.t < 0.34 ? [`hurt-${d}`, reactFrame(react, p.t, 0.34)] : ['dizzy', Math.floor(time * 10)]
      case 'recoil': return [`hurt-${d}`, spread(p.t, 0, 0.26, 1, 4)]
      case 'cast': return [`cast-${d}`, p.t < 0.03 ? 0 : 1 + (Math.floor(time * 18) % 4)]
      case 'win': return ['win', Math.floor(time * 9)]
      default:
    }
    return p.moving ? [`run-${d}`, Math.floor(run)] : [`idle-${d}`, Math.floor(time * 6 + id * 2)]
  }

  return {
    body,
    x: 0,
    y: 0,
    hit(dx = 0) { flash = 1; squashV -= 7; react = 0; sway.push(dx * 5) },
    impulse(v) { squashV += v },
    update(p, dt, time, alpha, { frozen, order }) {
      for (const g of ghosts) {
        if (g.life <= 0) continue
        g.life -= dt
        g.s.u.alpha.value = Math.max(0, (g.life / g.max) * 0.7)
        if (g.life <= 0) g.s.show(false)
      }
      const x = p.px + (p.x - p.px) * alpha
      const y = p.py + (p.y - p.py) * alpha
      this.x = x
      this.y = y
      // 步伐跟著實際速度，不會滑步
      if (p.moving) run += Math.hypot(p.vx, p.vy) * dt * 5.4
      flash = Math.max(0, flash - (frozen ? dt / 0.35 : dt) * 7)
      for (let left = dt; left > 1e-6; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120)
        squashV += (-squash * 480 - squashV * 22) * h
        squash += squashV * h
      }
      react += frozen ? dt / 0.35 : dt
      body.u.rot.value = -sway.step(dt)
      const sq = Math.max(0.78, Math.min(1.25, 1 + squash))
      body.u.scale.value.set(1 / Math.sqrt(sq), sq)
      body.frame(...choose(p, time))
      body.u.flip.value = p.dir === 'left' ? -1 : 1
      const jitter = frozen && p.state === 'stun' ? Math.sin(performance.now() * 0.19) * 0.075 : 0
      // 南側的牆會遮住通道下半部，所以站在看得見的地板中央
      body.at(x + jitter, y + 0.12)
      body.mesh.renderOrder = order(y) + 0.5
      const spirit = id === 1 && p.super > 0 && p.state !== 'cast'
      body.show(!(p.invul > 0 && p.state === 'run' && Math.sin(time * 45) > 0.25))
      body.u.alpha.value = spirit ? 0.72 : 1
      if (spirit) body.mesh.renderOrder = 340 // 穿牆時畫在牆的上方
      const rage = p.super > 0
      if (flash > 0.05) body.flash(flash > 0.6 ? '#ffffff' : '#ff3a3a', flash > 0.6 ? 0.85 : flash)
      else body.flash(LIGHT[id], rage ? 0.12 + 0.18 * (Math.floor(time * 20) % 2) : 0)
      body.edge(rage ? '#ffffff' : LIGHT[id], rage || p.gauge >= 100 ? 0.55 + 0.45 * Math.sin(time * 12) : 0)
      ghostT -= dt
      const quick = (rage && p.moving) || (p.state === 'slash' && p.t > 0.05 && p.t < 0.22) || (p.state === 'stun' && Math.hypot(p.vx, p.vy) > 4)
      if (quick && ghostT <= 0 && !frozen && dt > 0) {
        ghostT = 0.035
        const g = ghosts[ghostAt]
        ghostAt = (ghostAt + 1) % ghosts.length
        g.s.copy(body).show(true).flash(p.state === 'stun' ? '#ffffff' : TINT[id], 0.85)
        g.s.mesh.renderOrder = body.mesh.renderOrder - 0.2
        g.life = g.max = 0.2
      }
    }
  }
}
