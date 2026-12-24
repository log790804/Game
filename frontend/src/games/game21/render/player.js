// 依模擬狀態挑選球員的動作格。擊球動作分成「準備」與「打中之後」兩段，打中的瞬間一定是伸展到底的那一格。
import p1 from './p1.json'
import p2 from './p2.json'
import { createSway, spread } from '@/shared/pixel/swing'
import { art } from './world'

const SHEETS = [p1, p2]
const TINT = ['#ff4a5a', '#3f9dff']
const LIGHT = ['#ffb070', '#8fe9ff']
const { abs, floor, max, min, sin, sqrt } = Math
const pickAt = (t, cuts) => { let i = 0; while (i < cuts.length && t >= cuts[i]) i += 1; return i }
// 打中後的動作：[動作, 起始格, 結束格, 秒數, 第一格停留]
const AFTER = { spike: ['spike', 3, 7, 0.34, 0.07], tip: ['tip', 1, 4, 0.3, 0.09], block: ['block', 1, 3, 0.3, 0.12], set: ['set', 2, 5, 0.32, 0.03], bump: ['set', 2, 5, 0.26, 0.02] }

export function createPlayer(kit, id) {
  const sheet = kit.sheet(art(`p${id + 1}`), SHEETS[id])
  const ghosts = Array.from({ length: 7 }, () => ({ s: kit.sprite(sheet, { z: 18, lit: false }).show(false), life: 0, max: 1 }))
  const body = kit.sprite(sheet, { z: 20 + id })
  body.u.mul.value.setScalar(1.08)
  let ghostAt = 0
  let ghostT = 0
  let run = 0
  let flash = 0
  let squash = 0
  let squashV = 0
  let landT = 0
  let joy = 0
  let gloom = 0
  let armT = 0
  let act = null
  let actT = 0
  let struck = 0
  let tilt = 0
  let wasX = 0
  const sway = createSway({ stiff: 260, damp: 16, max: 0.3 })

  function choose(p, sim, time) {
    if (sim.phase === 'over' && p.ground) return sim.winner === id ? ['win', floor(time * 11)] : ['lose', floor(time * 6)]
    if (p.state === 'stun') return p.ground ? ['sit', min(3, floor(p.t * 9))] : ['hurt', p.t < 0.05 ? 1 : p.t < 0.14 ? 2 : 3]
    if (p.state === 'dive') return ['dive', pickAt(p.t, [0.03, 0.08, 0.14, 0.32, 0.45, 0.57, 0.64, 0.73])]
    if (act && (act !== 'bump' || p.ground)) {
      const [name, a, b, len, hold] = AFTER[act]
      return [name, actT < hold ? a : spread(actT, hold, len, a + 1, b)]
    }
    if (p.state === 'spike') return p.t < 0.13 || (p.easy && p.hitCd <= 0) ? ['spike', pickAt(p.t, [0.025, 0.05])] : ['spike', spread(p.t, 0.13, 0.38, 3, 7)]
    if (p.state === 'block') return ['block', p.t < 0.03 ? 0 : p.t < 0.32 || p.holding ? 1 + (floor(time * 12) % 2) : 3]
    if (p.state === 'set') return ['set', p.t < 0.035 ? 0 : p.t < 0.24 || p.holding ? 1 : 5]
    if (!p.ground) return p.vy > 9.5 ? ['jump', pickAt(12.6 - p.vy, [0.5, 1.1, 2])] : p.vy > -1.5 ? ['jump', 4] : ['fall', floor(time * 12)]
    if (abs(p.vx) > 0.8) return p.vx * p.dir > 0 ? ['run', floor(run)] : ['back', floor(run)]
    if (landT > 0) return ['land', pickAt(0.18 - landT, [0.06, 0.12])]
    if (armT > 0) return ['charge', floor(time * 12)]
    if (joy > 0) return ['win', floor(time * 12)]
    if (gloom > 0) return ['lose', floor(time * 6)]
    return ['idle', floor(time * 9)]
  }

  const api = {
    body, x: 0, y: 0,
    act(name) { act = name; actT = 0 },
    hit(k = 1) { flash = 1; squashV -= 5 * k; struck = k },
    impulse(v) { squashV += v },
    land() { landT = 0.18 },
    arm() { armT = 0.5 },
    mood(win) { joy = win ? 1.4 : 0; gloom = win ? 0 : 1.4 },
    reset() { joy = gloom = armT = landT = flash = 0; act = null; sway.reset() },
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
      run += abs(p.vx) * dt * 2.7
      landT -= dt
      armT -= dt
      joy = max(0, joy - dt)
      gloom = max(0, gloom - dt)
      actT += dt
      if (act && (actT > AFTER[act][3] || (p.ground && act !== 'set' && act !== 'bump'))) act = null
      flash = max(0, flash - dt * (frozen ? 20 : 8))
      for (let left = min(dt, 0.1); left > 1e-6; left -= 1 / 120) {
        const h = min(left, 1 / 120)
        squashV += (-squash * 500 - squashV * 24) * h
        squash += squashV * h
      }
      // 空中依速度拉長、最高點回復，讓起跳與落下有彈性
      const fly = p.ground || p.state === 'stun' ? 0 : min(0.09, abs(p.vy) * 0.0075) - 0.02
      const sq = max(0.78, min(1.24, 1 + squash + fly))
      body.u.scale.value.set(1 / sqrt(sq), sq)
      const [name, i] = choose(p, sim, time)
      body.frame(name, i)
      body.u.flip.value = p.face
      if (struck) { sway.push(-p.dir * 5.5 * struck); struck = 0 }
      // 起步往前傾、急停往後仰，速度變化越大越明顯
      const push = p.state === 'free' || p.state === 'set' ? p.vx * 0.012 + max(-0.16, min(0.16, (p.vx - wasX) * 0.05)) : 0
      wasX += (p.vx - wasX) * (1 - Math.exp(-dt * 9))
      tilt += (push - tilt) * (1 - Math.exp(-dt * 16))
      const lean = sway.step(dt) + tilt
      body.u.rot.value = -lean

      const jitter = frozen && p.state === 'stun' ? (floor(time * 60) % 2 ? 0.08 : -0.08) : 0
      api.x = p.px + (p.x - p.px) * alpha + jitter + lean * 0.5
      api.y = p.py + (p.y - p.py) * alpha
      if (name === 'win') api.y += abs(sin(time * 8)) * 0.18
      body.at(api.x, api.y)

      if (flash > 0.05) body.flash(flash > 0.6 ? '#ffffff' : '#ff3a3a', flash > 0.6 ? 0.8 : flash * 0.9)
      else if (p.armed) body.flash(LIGHT[id], 0.05 + 0.13 * (floor(time * 16) % 2))
      else body.flash('#ffffff', 0)
      const full = p.gauge >= 100 || p.armed
      body.edge(p.armed ? LIGHT[id] : '#ffe27a', full ? 0.55 + 0.45 * sin(time * 12) : 0)

      ghostT -= dt
      const quick = (p.state === 'dive' && p.t < 0.42) || act === 'spike' || (!p.ground && p.vy > 7) || (p.armed && (!p.ground || abs(p.vx) > 5))
      if (quick && ghostT <= 0 && !frozen && dt > 0) { ghostT = 0.04; api.ghost(TINT[id]) }
    }
  }
  return api
}
