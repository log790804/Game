// 兩側的施法者：沿用平台爭霸的騎士與死神圖集，只挑這款需要的動作。
import p1 from '../../game19/render/p1.json'
import p2 from '../../game19/render/p2.json'
import { assetUrl } from '@/utils/assetUrl'
import { createSway } from '@/shared/pixel/swing'
import { clip } from '../../game19/render/clips'

const TINT = ['#ff4a5a', '#3f9dff']
// 一次性動作：[動作名, 秒數, 揮出的時間]
const act2 = (cast, charge) => ({ flip: ['jab1', 0.34, 0.06], cast: [cast, 0.5, 0.08], guard: ['guard', 0.4], hurt: ['hurt', 0.36], gut: ['gut', 0.36], big: ['gut', 0.56], heal: ['win', 0.7], miss: ['land', 0.4], super: [charge, 9] })
const ACTS = [act2('upper', 'charge'), act2('smash', 'cast')]

export function createHero(kit, id) {
  const sheet = kit.sheet(assetUrl(`/assets/G19/pixel/p${id + 1}.png`), [p1, p2][id])
  const face = id ? -1 : 1
  const ghosts = Array.from({ length: 6 }, () => ({ s: kit.sprite(sheet, { z: 28, lit: false }).show(false), life: 0 }))
  const body = kit.sprite(sheet, { z: 30 + id })
  let act = null
  let t = 0
  let flash = 0
  let sq = 0
  let sqV = 0
  let dx = 0
  let gAt = 0
  let gT = 0
  let koT = -1
  let hits = 0
  const sway = createSway()

  const api = {
    x: 0, y: 0,
    play(name) { act = name; t = 0 },
    hit(k) { flash = 1; sqV -= 3 + k * 5; hits += 1; sway.push(-face * (2 + k * 4)); api.play(k > 0.5 ? 'big' : hits % 2 ? 'hurt' : 'gut') },
    impulse(v) { sqV += v },
    ko() { koT = 0 },
    reset() { act = null; koT = -1; dx = 0; flash = 0; ghosts.forEach((g) => { g.life = 0; g.s.show(false) }) },
    update(sim, dt, time) {
      const p = sim.players[id]
      const foe = sim.players[1 - id]
      t += dt
      flash = Math.max(0, flash - dt * 7)
      for (let left = dt; left > 1e-6; left -= 1 / 120) { const h = Math.min(left, 1 / 120); sqV += (-sq * 500 - sqV * 24) * h; sq += sqV * h }
      for (const g of ghosts) if (g.life > 0) { g.life -= dt; g.s.u.alpha.value = Math.max(0, (g.life / 0.22) * 0.7); if (g.life <= 0) g.s.show(false) }

      // 紅方必殺技會衝到對手面前連斬
      const dash = id === 0 && p.rush > 0 && (p.rush < 7 || p.rushT < 0.3)
      dx += ((dash ? foe.x - p.x - 1.3 : 0) - dx) * (1 - Math.exp(-dt * (dash ? 18 : 9)))
      const moving = Math.abs(dx) > 0.3
      let name = 'idle'
      let i = Math.floor(time * 8)
      let y = sim.floor
      const lean = sway.step(dt)
      const rot = koT >= 0 ? 0 : -lean
      let x = p.x + dx + lean * 1.2
      let flip = face
      if (koT >= 0) {
        koT += dt
        const k = Math.min(1, koT / 0.7)
        x -= face * 1.3 * k
        y += Math.sin(k * Math.PI) * 1.8
        ;[name, i] = k < 1 ? clip('fly', koT, 0.7) : clip('down', koT - 0.7, 1)
      } else if (sim.phase === 'over' && sim.winner === id && !moving) [name, i] = ['win', Math.floor(time * 9)]
      else if (p.rush > 0) {
        if (id === 0) [name, i] = !dash ? ['charge', Math.floor(time * 18)] : p.rush > 6 ? ['dash', Math.floor(time * 16)] : ['rush', 1 + ((6 - p.rush) * 2 + (p.rushT < 0.06 ? 1 : 0)) % 10]
        else [name, i] = p.rush > 6 ? ['cast', Math.floor(time * 14)] : ['beam', Math.floor(time * 16)]
      } else if (moving) { name = 'run'; i = Math.floor(time * 32); flip = -face } else if (p.freeze > 0) [name, i] = ['caught', 0]
      else if (act) {
        const [n, dur, hit] = ACTS[id][act]
        if (t >= dur) act = null
        else [name, i] = clip(n, t, dur, hit)
      } else if (p.hp <= 25) i = Math.floor(time * 13)
      const shake = p.freeze > 0 && foe.rush === 0 && Math.sin(time * 3) > 0.7 ? (Math.floor(time * 40) % 2) * 0.05 : 0
      const s = Math.max(0.78, Math.min(1.25, 1 + sq))
      body.frame(name, i).at(x + shake, y)
      body.u.flip.value = flip
      body.u.rot.value = rot
      body.u.scale.value.set(1 / Math.sqrt(s), s)
      api.x = x
      api.y = y
      if (flash > 0.05) body.flash(flash > 0.6 ? '#ffffff' : '#ff3a3a', flash > 0.6 ? 0.8 : flash * 0.9)
      else if (p.freeze > 0 && foe.rush === 0) body.flash('#7fdcff', 0.5)
      else body.flash('#ffe27a', p.rush > 0 ? 0.1 + 0.15 * (Math.floor(time * 20) % 2) : 0)
      body.edge(p.gauge >= 100 ? '#ffd45a' : TINT[id], p.gauge >= 100 ? 0.6 + 0.4 * Math.sin(time * 12) : 0)
      gT -= dt
      if ((dash || moving) && gT <= 0 && dt > 0) {
        gT = 0.035
        const g = ghosts[gAt]
        gAt = (gAt + 1) % ghosts.length
        g.s.copy(body).show(true).flash(TINT[id], 0.85)
        g.life = 0.22
      }
    }
  }
  return api
}
