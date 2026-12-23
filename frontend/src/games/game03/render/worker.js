// 站在樓頂的工人：跟著樓頂上下跳，揮大槌打鐵球，並用動作表現樓的狀態。
import { reactFrame } from '@/shared/pixel/swing'

const { min, max, sin, PI, abs } = Math
const HOP = 0.26

export function createWorker(sprite, id, fx) {
  const side = id ? -1 : 1
  let s
  const reset = () => { s = { x: null, y: 0, vy: 0, from: 0, hop: 0, goal: 0, falling: false, swing: 9, hurt: 9, cheer: 0, t: id * 0.4 } }
  reset()
  return {
    reset,
    event(e) {
      if (e.id !== id) return
      if (e.type === 'swing' || e.type === 'throw') s.swing = 0
      else if (e.type === 'bat') s.swing = 0.03
      else if (e.type === 'ballHit') s.hurt = 0
      else if (e.type === 'land' && e.grade === 'perfect' && e.combo > 1) s.cheer = 0.7
      else if (['bonus', 'gold', 'steal', 'tugHold', 'block', 'mark'].includes(e.type)) s.cheer = 1.1
    },
    frame(sim, p, dt, { x, top, sx, sy }) {
      s.t += dt
      s.swing += dt
      s.hurt += dt
      s.cheer -= dt
      // 站在靠對手的那一側，才打得到鐵球
      const goalX = x + side * 1.15
      s.x = s.x === null ? goalX : s.x + (goalX - s.x) * (1 - Math.exp(-dt * 22))
      if (top > s.goal + 0.01) { s.from = s.y; s.hop = HOP; s.falling = false }
      else if (top < s.goal - 0.01) { s.falling = true; s.hop = 0; s.vy = 3 }
      s.goal = top
      if (s.falling) {
        s.vy -= 34 * dt
        s.y += s.vy * dt
        if (s.y <= top) {
          s.y = top
          s.falling = false
          s.hurt = min(s.hurt, 0.1)
          fx.dust(sx(id, s.x), sy(id, top), 5, 0.7)
        }
      } else if (s.hop > 0) {
        s.hop = max(0, s.hop - dt)
        const k = 1 - s.hop / HOP
        s.y = s.from + (top - s.from) * min(1, k * 1.6) + sin(k * PI) * 0.55
      } else s.y = top

      const loop = (rate, n) => Math.floor(s.t * rate) % n
      const over = sim.phase === 'over'
      const coming = sim.ball?.to === id
      let a = 'idle'
      let i = loop(7, 6)
      if (over && !s.falling) { a = sim.winner === id ? 'cheer' : sim.winner < 0 ? 'idle' : 'sad'; i = loop(a === 'cheer' ? 9 : 4, a === 'idle' ? 6 : 4) }
      else if (s.falling) { a = 'fall'; i = loop(14, 2) }
      else if (s.hurt < 0.4) { a = 'hurt'; i = min(1, reactFrame(s.hurt, s.hurt, 0.4, 3)) }
      else if (s.swing < 0.32) { a = 'swing'; i = s.swing < 0.025 ? 0 : s.swing < 0.11 ? 1 : s.swing < 0.2 ? 2 : 3 }
      else if (sim.tug) { a = 'pull'; i = loop(sim.tug.by === id ? 8 : 12, 2) }
      else if (coming) { a = 'ready'; i = loop(8, 4) }
      else if (p.danger > 0) { a = 'wobble'; i = loop(12, 4) }
      else if (s.hop > 0) { a = 'hop'; i = s.hop > HOP * 0.85 ? 0 : s.hop > HOP * 0.4 ? 1 : 2 }
      else if (s.cheer > 0) { a = 'cheer'; i = loop(10, 4) }
      else if (abs(p.sv) > 2.6) { a = 'wobble'; i = loop(9, 4) }
      sprite.show(true).frame(a, i).at(sx(id, s.x), sy(id, s.y))
      sprite.u.flip.value = side
      sprite.u.rot.value = 0
      sprite.flash('#ffffff', s.hurt < 0.06 ? 0.8 : 0)
    }
  }
}
