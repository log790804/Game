// 依規則狀態挑選槍手的動作格，並處理後座力、後空翻、中彈飛出與掉帽子。
import p1 from './p1.json'
import p2 from './p2.json'
import { RULES } from '../sim'
import { assetUrl } from '@/utils/assetUrl'
import { spread } from '@/shared/pixel/swing'

export const STAND_X = 4.8
export const LINE_Y = 1.72 // 槍口與子彈的高度
export const MUZZLE = 1.8
export const TINT = ['#ff4a5a', '#3f9dff']
export const LIGHT = ['#ffb070', '#8fe9ff']
const SHEETS = [p1, p2]
const { PI } = Math

export function createDuelist(kit, stage, id) {
  const side = id ? 1 : -1
  const face = -side
  const sheet = kit.sheet(assetUrl(`/assets/G18/pixel/p${id + 1}.png`), SHEETS[id])
  const ghosts = Array.from({ length: 7 }, () => ({ s: kit.sprite(sheet, { z: 18, lit: false }).show(false), life: 0, max: 1 }))
  const body = kit.sprite(sheet, { z: 20 + id })
  body.u.flip.value = face
  const hat = kit.image(assetUrl(`/assets/G18/pixel/hat${id + 1}.png`), 56, id ? 40 : 34, { z: 24, normal: true }).show(false)
  hat.u.flip.value = face
  const st = {}
  let ghostAt = 0

  function reset() {
    Object.assign(st, { name: '', since: 0, back: 0, y: 0, vx: 0, vy: 0, jump: 0, recoil: 0, shot: 9, squash: 0, squashV: 0, flash: 0, ghost: 0, shots0: 0, hx: 0, hy: 0, hvx: 0, hvy: 0, lost: false })
  }
  reset()

  function choose(sim) {
    const p = sim.duel[id]
    const o = sim.duel[1 - id]
    if (sim.phase === 'over') return p.hp > 0 ? 'win' : 'down'
    if (sim.phase === 'hit') {
      if (p.act === 'hit') return sim.t < 0.09 ? 'hurt' : st.y > 0.02 || sim.t < 0.15 ? 'air' : p.hp > 0 && sim.t > 1.45 ? 'getup' : 'down'
      if (o.act === 'hit') return sim.t < 0.5 ? 'aim' : sim.t < 1.05 ? 'spin' : 'win'
      return 'aim'
    }
    if (st.back > 0.02) return 'walk'
    if (sim.phase === 'intro') return sim.t < (sim.round === 1 ? 1.75 : 0.65) ? 'tip' : 'idle'
    if (sim.phase === 'clash') return 'clash'
    if (p.act === 'feint') return 'feint'
    if (p.act === 'dodge' || p.act === 'recover') return p.act
    if (p.act === 'shoot') return 'aim'
    if (p.jam > 0) return 'jam'
    if (p.reloading) return 'reload'
    return sim.phase === 'stand' || (sim.phase === 'live' && !p.drew && p.stats.shots === st.shots0) ? 'tense' : 'aim'
  }

  function index(name, sim, time) {
    const p = sim.duel[id]
    const t = st.since
    switch (name) {
      case 'idle': case 'win': return t * 7
      case 'tense': return time * 7
      case 'tip': return t < 0.75 ? spread(t, 0, 0.36, 0, 4) : t < 0.84 ? 5 : 6
      case 'feint': return p.t < 0.05 ? spread(p.t, 0, 0.05, 0, 1) : p.t < 0.2 ? spread(p.t, 0.05, 0.09, 2, 3) : p.t < 0.3 ? 4 : 5
      case 'aim': return t * 6
      case 'clash': return time * 22
      case 'dodge': return p.t < 0.02 ? 1 : p.t < 0.035 ? 2 : spread(p.t, 0.035, RULES.dodge, 3, 14)
      case 'recover': return time * 20
      case 'jam': return time * 22
      case 'reload': return ((RULES.reload - p.cool) / RULES.reload) * 16 % 8
      case 'hurt': return spread(sim.t, 0, 0.09, 0, 3)
      case 'air': return t * 30
      case 'down': return t < 0.05 ? 0 : t < 0.14 ? 1 : t < 0.2 ? 2 : 3
      case 'getup': return spread(t, 0, 0.42, 0, 4)
      case 'walk': return time * 26
      case 'spin': return t * 52
      default: return 0
    }
  }

  const api = {
    id, body, st, side, face, reset,
    get x() { return side * (STAND_X + st.back) },
    get y() { return st.y + st.jump },
    round(sim) { st.shots0 = sim.duel[id].stats.shots },
    kick(k) { st.shot = 0; st.recoil = Math.max(st.recoil, 0.3 * k); st.squashV -= 2 * k },
    nudge(k) { st.recoil = Math.max(st.recoil, k); st.squashV -= 2 },
    hit(k, dead) {
      Object.assign(st, { flash: 1, vy: dead ? 9.4 : 5.4 + k, vx: dead ? 4.8 : 3, y: 0.01, squashV: -6, hx: api.x, hy: 2.4, hvx: side * 2.2, hvy: 7.5, lost: true })
      hat.u.rot.value = 0
    },
    ghost(color, life = 0.2) {
      const g = ghosts[ghostAt]
      ghostAt = (ghostAt + 1) % ghosts.length
      g.s.copy(body).show(true).flash(color, 0.85)
      g.life = g.max = life
    },
    // 回傳落地瞬間的速度，讓場景噴塵土
    update(sim, dt, time, real) {
      const p = sim.duel[id]
      let landed = 0
      for (const g of ghosts) {
        if (g.life <= 0) continue
        g.life -= dt
        g.s.u.alpha.value = Math.max(0, (g.life / g.max) * 0.7)
        if (g.life <= 0) g.s.show(false)
      }
      const name = choose(sim)
      if (name !== st.name) { st.name = name; st.since = 0 }
      st.since += dt
      st.shot += dt
      st.flash = Math.max(0, st.flash - real * 6)
      st.recoil *= Math.exp(-9 * dt)
      for (let left = dt; left > 1e-6; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120)
        st.squashV += (-st.squash * 460 - st.squashV * 22) * h
        st.squash += st.squashV * h
      }
      // 後空翻：起跳極快，最後一刻才按也來得及離地
      if (name === 'dodge') st.jump = 1.35 * (1 - Math.exp(-p.t * 30)) * (1 - Math.max(0, p.t - 0.16) * 2.4)
      else {
        const was = st.jump
        st.jump = Math.max(0, st.jump - dt * 8)
        if (was > 0 && st.jump === 0) { landed = 4; st.squashV -= 4 }
      }
      // 中彈往後飛，落地彈一下
      if (st.y > 0 || st.vy) {
        for (let left = dt; left > 1e-6; left -= 1 / 120) {
          const h = Math.min(left, 1 / 120)
          st.vy -= 21 * h
          st.y += st.vy * h
          st.back += st.vx * h
          if (st.y > 0) continue
          st.y = 0
          landed = Math.max(landed, -st.vy)
          if (st.vy < -3.2) { st.vy *= -0.32; st.vx *= 0.4; st.squashV -= 4 } else { st.vy = 0; st.vx = 0; break }
        }
      } else if (name === 'walk') st.back = Math.max(0, st.back - dt * 3.6)

      const hatless = st.lost && !['air', 'down', 'getup'].includes(name)
      if (hatless) st.lost = false // 起身後把帽子戴回去
      hat.show(st.lost)
      if (st.lost) {
        for (let left = dt; left > 1e-6; left -= 1 / 120) {
          const h = Math.min(left, 1 / 120)
          st.hvy -= 11 * h
          st.hx += st.hvx * h
          st.hy = Math.max(0.16, st.hy + st.hvy * h)
          if (st.hy > 0.17) hat.u.rot.value -= side * 9 * h
          else { hat.u.rot.value = 0; st.hvx *= Math.exp(-10 * h); st.hvy = Math.min(0, st.hvy) }
        }
        hat.at(st.hx, st.hy)
      }

      const firing = st.shot < 0.26 && ['aim', 'clash'].includes(name)
      // 從對峙直接開槍時先帶一格拔槍的殘影
      if (firing && name === 'aim') st.shot < 0.018 && st.since < 0.03 ? body.frame('draw', 1) : body.frame('shoot', spread(st.shot, 0.018, 0.26, 0, 5))
      else body.frame(name, Math.floor(index(name, sim, time)))
      const push = name === 'clash' ? (sim.clash?.push ?? 0) * side * 0.35 : 0
      const shiver = name === 'tense' ? Math.sin(time * 31) * 0.012 * Math.min(1, sim.t / 2) : name === 'clash' ? (Math.floor(time * 50) % 2) * 0.05 : 0
      const sq = Math.max(0.78, Math.min(1.24, 1 + st.squash))
      body.u.scale.value.set(1 / Math.sqrt(sq), sq)
      const lie = name === 'down' ? 0.4 : 0
      body.at(side * (STAND_X + st.back + st.recoil + shiver) + push, st.y + st.jump + lie)
      return landed
    },
    gun: () => ({ x: side * (STAND_X - MUZZLE + st.recoil), y: LINE_Y }),
    dir: id ? PI : 0
  }
  return api
}
