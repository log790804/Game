// 依模擬狀態挑選球員的動作格，並回報手的位置讓球貼上去。
import p1 from './p1.json'
import p2 from './p2.json'
import { createSway } from '@/shared/pixel/swing'
import { BALL_R } from '../sim'
import { art } from './world'

const SHEETS = [p1, p2]
const TINT = ['#ff4a5a', '#3f9dff']
const LIGHT = ['#ffb070', '#8fe9ff']
const { abs, floor, max, min, sin } = Math
const pickAt = (t, cuts) => { let i = 0; while (i < cuts.length && t >= cuts[i]) i += 1; return i }

export function createPlayer(kit, stage, id) {
  const sheet = kit.sheet(art(`p${id + 1}`), SHEETS[id])
  const ghosts = Array.from({ length: 6 }, () => ({ s: kit.sprite(sheet, { z: 18, lit: false }).show(false), life: 0, max: 1 }))
  const body = kit.sprite(sheet, { z: 20 + id })
  body.u.mul.value.setScalar(1.1)
  let ghostAt = 0
  let ghostT = 0
  let run = 0
  let drib = 0
  let flash = 0
  let squash = 0
  let squashV = 0
  let landT = 0
  let slamT = 9
  let quakeT = 9
  let joy = 0
  let gloom = 0
  let sat = false
  let struck = false
  let low = 0
  const sway = createSway({ stiff: 260, damp: 16, max: 0.3 })

  function choose(p, sim, time) {
    const held = sim.ball.holder === id
    const speed = abs(p.vx)
    if (sim.phase === 'over' && p.ground) return sim.winner === id ? ['win', floor(time * 9)] : sim.winner >= 0 ? ['lose', floor(time * 4)] : ['idle', floor(time * 8)]
    if (sim.clash && (p.state === 'dunk' || p.state === 'block')) return [sim.clash.dunker === id ? 'press' : 'push', floor(time * 20)]
    switch (p.state) {
      case 'charge': return [p.ground ? 'aim' : 'aimAir', min(3, floor(p.charge * 7))]
      case 'dash': return held ? ['cross', pickAt(p.t, [0.03, 0.12, 0.2])] : ['dash', floor(time * 14)]
      case 'steal': return ['steal', pickAt(p.t, [0.05, 0.17, 0.3])]
      case 'block': return ['block', pickAt(p.t, [0.03, 0.15, 0.32])]
      case 'dunk': {
        const k = p.t / p.dunkTime
        if (p.big2 && k > 0.08 && k < 0.8) return ['spin', floor((k - 0.08) * 16)]
        return ['dunk', pickAt(k, [0.12, 0.3, 0.8])]
      }
      case 'super': return ['quake', 0]
      case 'stun':
        if (!p.ground) return ['hurt', 1]
        if (sat) return ['sit', pickAt(p.t, [0.09, 0.24])]
        return p.stunFor > 0.6 ? ['dizzy', floor(time * 8)] : ['hurt', 0]
      default:
    }
    if (quakeT < 0.3) return ['quake', quakeT < 0.14 ? 1 : 2]
    if (slamT < 0.4 && !p.ground) return slamT < 0.1 ? ['dunk', 4] : ['hang', floor(slamT * 7)]
    if (p.t < 0) return ['shoot', min(2, floor((p.t + 0.3) * 10))]
    if (!p.ground) return held ? ['hold', p.vy > 0 ? 0 : 1] : p.vy > 5 ? ['jump', 0] : p.vy > 0 ? ['jump', 1] : ['fall', floor(time * 11)]
    if (p.shield) return ['drib', floor(drib * 6)]
    if (speed > 0.8) return held ? ['runball', floor(run)] : ['run', floor(run)]
    if (held) return ['drib', floor(drib * 6)]
    if (landT > 0) return ['land', landT > 0.07 ? 0 : 1]
    if (joy > 0) return ['win', floor(time * 9)]
    if (gloom > 0) return ['lose', floor(time * 4)]
    return sim.ball.holder === 1 - id && sim.phase === 'play' ? ['guard', floor(time * 8)] : ['idle', floor(time * 8)]
  }

  const api = {
    body, x: 0, y: 0,
    hit() { flash = 1; squashV -= 5; struck = true },
    impulse(v) { squashV += v },
    land() { landT = 0.14 },
    slam() { slamT = 0 },
    quake() { quakeT = 0 },
    sit(v) { sat = v },
    mood(win) { joy = win ? 1.3 : 0; gloom = win ? 0 : 1.3 },
    // 持球時球心的位置
    ball(p) {
      const list = SHEETS[id].hands[body.name]
      const h = list[((body.index % list.length) + list.length) % list.length]
      const at = (i) => [api.x + (p.face * h[i]) / 40, api.y + h[i + 1] / 40]
      const [x, y] = at(0)
      if (body.name === 'drib' || body.name === 'runball') {
        const f = body.name === 'drib' ? drib % 1 : (run / 8) % 1
        const u = (f - 0.25) / 0.5
        const top = y - 0.22
        return { x: x + p.face * 0.08, y: u > 0 && u < 1 ? BALL_R + (top - BALL_R) * abs(1 - 2 * u) : top }
      }
      if (body.name === 'cross') return { x: x + p.face * 0.1, y: max(BALL_R, y - 0.12) }
      if (['dunk', 'spin', 'press'].includes(body.name)) return body.index === 0 && body.name === 'dunk' ? { x: x + p.face * 0.1, y: y + 0.12 } : { x: x + p.face * 0.08, y: y + 0.2 }
      const [bx, by] = at(2)
      return { x: (x + bx) / 2 + p.face * 0.06, y: max(y, by) + 0.12 }
    },
    ghost(color, life = 0.24) {
      const g = ghosts[ghostAt]
      ghostAt = (ghostAt + 1) % ghosts.length
      g.s.copy(body).show(true).flash(color, 0.85)
      g.life = g.max = life
    },
    update(p, sim, dt, time, alpha) {
      for (const g of ghosts) {
        if (g.life <= 0) continue
        g.life -= dt
        g.s.u.alpha.value = max(0, (g.life / g.max) * 0.7)
        if (g.life <= 0) g.s.show(false)
      }
      const frozen = sim.freeze > 0
      run += abs(p.vx) * dt * 2.6
      drib += dt * 1.9
      landT -= dt
      slamT += dt
      quakeT += dt
      joy = max(0, joy - dt)
      gloom = max(0, gloom - dt)
      flash = max(0, flash - dt * (frozen ? 20 : 8))
      if (p.state !== 'stun') sat = false
      for (let left = min(dt, 0.1); left > 1e-6; left -= 1 / 120) {
        const h = min(left, 1 / 120)
        squashV += (-squash * 500 - squashV * 24) * h
        squash += squashV * h
      }
      const sq = max(0.78, min(1.24, 1 + squash - low))
      body.u.scale.value.set(1 / Math.sqrt(sq), sq)
      low += ((p.shield ? 0.09 : 0) - low) * min(1, dt * 18) // 護球時壓低重心
      const [name, i] = choose(p, sim, time)
      body.frame(name, i)
      body.u.flip.value = p.face
      // 被抄截、火鍋或撞倒時往後仰再彈回
      if (struck) { sway.push(-p.face * 5.5); struck = false }
      const lean = sway.step(dt)
      body.u.rot.value = -lean

      const shaky = sim.clash && (p.state === 'dunk' || p.state === 'block') ? 0.05 : frozen && p.state === 'stun' ? 0.08 : 0
      const jitter = shaky ? (floor(time * 60) % 2 ? shaky : -shaky) : 0
      api.x = p.px + (p.x - p.px) * alpha + jitter + lean * 0.5
      api.y = p.py + (p.y - p.py) * alpha
      if (name === 'win') api.y += abs(sin(time * 7)) * 0.14
      body.at(api.x, api.y)

      const power = p.state === 'super' || (p.state === 'dunk' && p.big2)
      if (flash > 0.05) body.flash(flash > 0.6 ? '#ffffff' : '#ff3a3a', flash > 0.6 ? 0.8 : flash * 0.9)
      else if (power) body.flash(LIGHT[id], 0.05 + 0.14 * (floor(time * 20) % 2))
      else body.flash('#ffffff', 0)
      const full = p.gauge >= 100 || power
      body.edge(p.wind > 0 ? '#7affc4' : full ? '#ffe27a' : LIGHT[id], full || p.wind > 0 ? 0.55 + 0.45 * sin(time * 12) : 0)

      ghostT -= dt
      const quick = p.state === 'dash' || p.state === 'dunk' || p.state === 'super' || (p.wind > 0 && abs(p.vx) > 5)
      if (quick && ghostT <= 0 && !frozen && !sim.clash && dt > 0) { ghostT = 0.04; api.ghost(p.wind > 0 ? '#5affb0' : TINT[id]) }
    }
  }
  return api
}
