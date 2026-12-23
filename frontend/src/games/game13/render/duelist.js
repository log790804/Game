// 棋盤兩側的棋手：動作、受擊閃白與輪到時的亮度。
import { HOME } from '../layout'

// 每個動作每格的秒數；loop 代表循環
const ANIM = {
  idle: { t: 0.16, loop: true }, think: { t: 0.17, loop: true }, win: { t: 0.12, loop: true }, lose: { t: 0.2, loop: true },
  cast: { t: [0.03, 0.05, 0.16, 0.12, 0.12] }, skill: { t: [0.06, 0.08, 0.1, 0.12, 0.3] }, taunt: { t: [0.1, 0.22, 0.24] }, hurt: { t: [0.1, 0.34, 0.3] }
}

export function createDuelist(kit, stage, sheet, id) {
  const side = id ? 1 : -1
  const shadow = kit.sprite(sheet, { z: 6, lit: false })
  shadow.u.mul.value.set(0, 0, 0)
  shadow.u.alpha.value = 0.45
  shadow.u.scale.value.set(1, -0.32)
  const body = kit.sprite(sheet, { z: 8 })
  let name = 'idle'
  let t = 0
  let flash = 0
  let knock = 0
  let lit = 1
  let crouch = 0
  const play = (n) => { name = n; t = 0 }
  return {
    x: side * HOME.x, y: HOME.y, body, play,
    hand: () => [side * (HOME.x - 0.95), HOME.y + 1.35],
    hit(k = 1) { play('hurt'); flash = 1; knock = 0.5 * k },
    update(dt, { rest, active, over, brace }) {
      t += dt
      const a = ANIM[name]
      const count = body.count(name)
      let k = 0
      if (a.loop) k = Math.floor(t / a.t) % count
      else {
        let left = t
        while (k < count && left >= a.t[k]) { left -= a.t[k]; k += 1 }
        if (k >= count) { play(rest); k = 0 }
      }
      if (ANIM[name].loop && name !== rest) { play(rest); k = 0 }
      flash = Math.max(0, flash - dt * 7)
      knock *= Math.exp(-dt * 5)
      lit += ((active || over ? 1 : 0.62) - lit) * Math.min(1, dt * 8)
      // 準備接光彈時微微壓低身體
      crouch += ((brace ? 1 : 0) - crouch) * Math.min(1, dt * 14)
      body.u.scale.value.set(1 + crouch * 0.03, 1 - crouch * 0.05)
      const x = side * (HOME.x + knock)
      for (const s of [shadow, body]) { s.frame(name, k).at(x, HOME.y); s.u.flip.value = -side }
      body.u.mul.value.setScalar(lit)
      body.flash('#ffffff', flash * 0.85)
    },
    reset() { play('idle'); flash = knock = 0 }
  }
}
