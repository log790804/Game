// 依模擬狀態挑選球員的動作格，並回報手的位置讓球貼上去。
import p1 from './p1.json'
import p2 from './p2.json'
import { createSway } from '@/shared/pixel/swing'
import { BALL_R, RULES } from '../sim'
import { art } from './world'

const SHEETS = [p1, p2]
const LIGHT = ['#ffb070', '#8fe9ff']
const { abs, floor, max, min, sin } = Math
const pickAt = (t, cuts) => { let i = 0; while (i < cuts.length && t >= cuts[i]) i += 1; return i }

export function createPlayer(kit, stage, id) {
  const sheet = kit.sheet(art(`p${id + 1}`), SHEETS[id])
  const body = kit.sprite(sheet, { z: 20 + id })
  body.u.mul.value.setScalar(1.1)
  let run = 0
  let drib = 0
  let flash = 0
  let squash = 0
  let squashV = 0
  let joy = 0
  let struck = false
  const sway = createSway({ stiff: 260, damp: 16, max: 0.3 })

  function choose(p, sim, time) {
    const held = p.reload <= 0
    const speed = abs(p.vx)
    if (sim.phase === 'over') return sim.winner === id ? ['win', floor(time * 9)] : sim.winner >= 0 ? ['lose', floor(time * 4)] : ['idle', floor(time * 8)]
    if (p.state === 'ice') return ['hurt', 0]
    if (p.state === 'stun') return p.t < 0.75 ? ['sit', pickAt(p.t, [0.09, 0.24])] : ['dizzy', floor(time * 8)]
    if (p.state === 'charge') return ['aim', min(3, floor((p.reach / p.dist) * 4))]
    if (p.shotT < 0.3) return ['shoot', min(2, floor(p.shotT * 10))]
    if (p.castT < 0.4) return ['block', pickAt(p.castT, [0.05, 0.28, 0.35])]
    if (speed > 0.8) return held ? ['runball', floor(run)] : ['run', floor(run)]
    if (joy > 0 && !held) return ['win', floor(time * 9)]
    return held ? ['drib', floor(drib * 6)] : ['idle', floor(time * 8)]
  }

  const api = {
    body, x: 0, y: 0,
    hit() { flash = 1; squashV -= 5; struck = true },
    impulse(v) { squashV += v },
    cheer() { joy = 0.6 },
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
      const [bx, by] = at(2)
      return { x: (x + bx) / 2 + p.face * 0.06, y: max(y, by) + 0.12 }
    },
    update(p, sim, dt, time, alpha) {
      const frozen = sim.freeze > 0
      run += abs(p.vx) * dt * 2.6
      drib += dt * 1.9
      joy = max(0, joy - dt)
      flash = max(0, flash - dt * (frozen ? 20 : 8))
      for (let left = min(dt, 0.1); left > 1e-6; left -= 1 / 120) {
        const h = min(left, 1 / 120)
        squashV += (-squash * 500 - squashV * 24) * h
        squash += squashV * h
      }
      const sq = max(0.78, min(1.24, 1 + squash))
      body.u.scale.value.set(1 / Math.sqrt(sq), sq)
      const [name, i] = choose(p, sim, time)
      body.frame(name, i)
      body.u.flip.value = p.face
      // 被砸中或凍住時往後仰再彈回
      if (struck) { sway.push(-p.face * 5.5); struck = false }
      const lean = sway.step(dt)
      body.u.rot.value = -lean

      api.x = p.px + (p.x - p.px) * alpha + lean * 0.5
      api.y = 0
      if (name === 'win') api.y += abs(sin(time * 7)) * 0.14
      body.at(api.x, api.y)

      if (flash > 0.05) body.flash(flash > 0.6 ? '#ffffff' : '#ff3a3a', flash > 0.6 ? 0.8 : flash * 0.9)
      else if (p.state === 'ice') body.flash('#8fdcff', 0.45)
      else body.flash('#ffffff', 0)
      const full = p.gauge >= 100
      const hot = p.streak >= RULES.fire
      body.edge(hot ? '#ff9a3a' : full ? '#ffe27a' : LIGHT[id], full || hot ? 0.55 + 0.45 * sin(time * 12) : 0)
    }
  }
  return api
}
