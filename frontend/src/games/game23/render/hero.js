// 兩位偵探：依規則狀態挑動作，格與格之間用彈簧補上擺動
import { createSway } from '../../../shared/pixel/swing.js'
import { HERO } from '../layout.js'

const LOOP = { idle: 5, think: 6, win: 9 }
const ONCE = { point: 15, hurt: 13, blink: 8 }

export function createHero(kit, sheet, id) {
  const body = kit.sprite(sheet, { z: 34 })
  const sway = createSway({ stiff: 210, damp: 13, max: 0.3 })
  const side = id ? -1 : 1
  let name = 'idle'
  let t = 0
  let stay = 0
  let blink = 2
  let glow = 0
  let jump = 0
  let vy = 0
  const hero = {
    x: (id ? 1 : -1) * HERO.x,
    play(n, seconds = 1.4) { name = n; t = 0; stay = seconds; sway.push(n === 'hurt' ? 5 * side : n === 'point' ? -3.4 * side : 1.6 * side); if (n === 'win') vy = 190 },
    nudge(k) { sway.push(k * side) },
    flash(k) { glow = Math.max(glow, k) },
    reset() { name = 'idle'; stay = 0; jump = vy = 0; sway.reset() },
    draw(dt, thinking, tint) {
      t += dt
      stay -= dt
      if (stay <= 0 && !['idle', 'think'].includes(name)) { name = 'idle'; t = 0 }
      if (stay <= 0) { const n = thinking ? 'think' : 'idle'; if (n !== name) { name = n; t = 0 } }
      blink -= dt
      if (blink < -0.12) blink = 2.2 + Math.random() * 3
      const n = body.count(name)
      let f
      if (LOOP[name]) {
        f = Math.floor(t * LOOP[name])
        // 起手格只播一次，後面來回循環
        if (name !== 'idle') { const from = name === 'think' ? 1 : 1; if (f >= n) f = from + ((f - n) % (n - from)) }
      } else f = Math.min(n - 1, Math.floor(t * ONCE[name]))
      body.frame(name === 'idle' && blink < 0 ? 'blink' : name, name === 'idle' && blink < 0 ? 0 : f)
      if (jump > 0 || vy > 0) { vy -= 900 * dt; jump = Math.max(0, jump + vy * dt); if (!jump) vy = name === 'win' && stay > 0.4 ? 170 : 0 }
      const lean = sway.step(dt)
      glow = Math.max(0, glow - dt * 4)
      body.at(hero.x / 40, (HERO.y + jump) / 40)
      body.u.rot.value = lean * 0.35
      const sq = 1 + Math.min(0.06, jump / 400) - Math.abs(lean) * 0.12
      body.u.scale.value.set(1 / sq, sq)
      body.u.mul.value.setScalar(tint)
      body.flash('#ffffff', glow)
    }
  }
  return hero
}
