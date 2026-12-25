// 戲台兩側的角色：拿到炸彈時慌張、接對時把炸彈拋出去、爆炸時被炸飛。沿用平台爭霸的角色圖集。
import { assetUrl } from '@/utils/assetUrl'
import { createSway } from '@/shared/pixel/swing'
import { clip } from '../../game19/render/clips'
import p1 from '../../game19/render/p1.json'
import p2 from '../../game19/render/p2.json'
import { GROUND, STAND } from '../layout'

const TINT = ['#ff4a5a', '#3f9dff']
const Y = GROUND / 40

export function createThrower(kit, id) {
  const body = kit.sprite(kit.sheet(assetUrl(`/assets/G19/pixel/p${id + 1}.png`), [p1, p2][id]), { z: 10 + id })
  const side = id ? 1 : -1
  const home = (side * STAND) / 40
  const sway = createSway()
  let x = home
  let act = null
  let squash = 0
  let speed = 0
  let flash = 0
  let soot = 0

  const ACTS = {
    toss: (t) => (t < 0.42 ? [...clip('upper', t, 0.42, 0.06), home - side * 0.15] : null),
    cast: (t) => (t < 0.55 ? [id ? 'cast' : 'charge', Math.floor(t * 14), home] : null),
    oops: (t) => (t < 0.4 ? [...clip('hurt', t, 0.4), home + side * 0.12] : null),
    boom: (t) => (t < 0.55 ? [...clip('fly', t, 0.55), home + side * 0.7] : t < 1.5 ? [...clip('down', t - 0.55, 1), home + side * 0.7] : t < 1.8 ? [...clip('stand', t - 1.5, 0.3), home + side * 0.4] : t < 2.8 ? ['dizzy', Math.floor(t * 9), home] : null),
    out: (t) => (t < 0.55 ? [...clip('fly', t, 0.55), home + side * 0.7] : [...clip('down', t - 0.55, 1), home + side * 0.7]),
    win: (t) => ['win', Math.floor(t * 9), home]
  }
  return {
    get x() { return x },
    y: Y + 1.1,
    reset() { act = null; x = home; flash = soot = 0 },
    play(name) { if (act?.name !== 'out') act = { name, t: 0 } },
    hit(k) { flash = 1; speed -= 5; sway.push(side * (2 + k * 4)) },
    burn() { soot = 1 },
    catch() { speed -= 3.4 },
    // panic：手上有炸彈時的緊張程度 0～1；沒拿時為 0
    update(p, panic, clock, dt) {
      let pose = null
      if (act) {
        act.t += dt
        pose = ACTS[act.name](act.t)
        if (!pose) act = null
      }
      if (!pose) pose = p.stun > 0 ? ['dizzy', Math.floor(clock * 9), home] : [panic > 0.72 ? 'charge' : 'idle', Math.floor(clock * (9 + panic * 12)), home + (panic > 0.4 ? Math.sin(clock * 46) * 0.035 * panic : 0)]
      const [name, i, to] = pose
      x += (to - x) * (1 - Math.exp(-dt * 16))
      body.frame(name, i)
      body.u.flip.value = -side
      for (let left = dt; left > 1e-6; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120)
        speed += (-squash * 420 - speed * 20) * h
        squash += speed * h
      }
      const k = Math.max(0.8, Math.min(1.22, 1 + squash))
      body.u.scale.value.set(1 / Math.sqrt(k), k)
      const blown = act?.name === 'boom' || act?.name === 'out'
      const air = blown && act.t < 0.5 ? Math.sin((act.t / 0.5) * Math.PI) * 1.5 : 0
      const lean = sway.step(dt)
      body.u.rot.value = blown ? 0 : -lean
      body.at(x, Y + air)
      // 被炸到後黑一陣子
      soot = Math.max(0, soot - dt * 0.4)
      const dark = 1 - Math.min(1, soot * 1.6) * 0.62
      body.u.mul.value.set(dark, dark, dark)
      flash = Math.max(0, flash - dt * 7)
      body.flash(flash > 0.55 ? '#ffffff' : '#ff3a3a', flash > 0.55 ? 0.8 : flash * 0.9)
      body.edge(TINT[id], p.gauge >= 100 ? 0.55 + 0.45 * Math.sin(clock * 12) : 0)
    }
  }
}
