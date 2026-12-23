// 依模擬狀態挑選動作格，並處理閃白、殘影、壓縮回彈與受擊抖動。
import { FIGHTERS, MOVES } from '../moves.js'
import { RULES } from '../sim.js'
import { TEAM, U } from './units.js'

const LONG = new Set(['hook', 'upper'])
const FAST = new Set(['rush', 'fly', 'dive', 'spin', 'hook'])

// 命中那一格一定是手腳完全伸展的格子，頓幀時打擊才清楚
function attackFrame(f) {
  const m = MOVES[f.move]
  const { t } = f
  const strike = m.wind - 0.012
  const off = m.wind + m.live
  if (f.move === 'dive') return t < strike ? 0 : 1 + (Math.floor(t * 20) % 2)
  if (f.move === 'airJab') return t < strike ? 0 : t < off ? 1 : 2
  if (f.move === 'spin') return t < strike ? Math.min(2, Math.floor((t / strike) * 3)) : t < off + m.rest * 0.45 ? 3 : 4
  if (LONG.has(f.move)) return t < strike * 0.6 ? 0 : t < strike ? 1 : t < off ? 2 : t < off + m.rest * 0.6 ? 3 : 4
  return t < strike ? 0 : t < m.wind + 0.04 ? 1 : t < off + m.rest * 0.4 ? 2 : 3
}
function specialFrame(f) {
  const { t } = f
  const go = { flame: 0.12, wind: 0.1, volt: 0.2, rock: 0.3 }[f.kind]
  if (t < go) return Math.floor(t * 20) % 2
  if (f.kind === 'wind') return t < 0.62 ? 2 + (Math.floor((t - go) * 24) % 4) : 0
  return t < go + 0.07 ? 2 : 3
}
function ultimateFrame(f) {
  const { t } = f
  if (f.kind === 'flame') return f.stage === 2 ? 1 + 4 * (t < 0.14) : f.stage === 1 ? 2 + (f.ticks % 4) : f.stage === 0 && t < 0.06 ? 1 : 2
  if (f.kind === 'rock') return f.stage === 2 ? (t < 0.1 ? 4 : 5) : f.vy > 0 ? 2 : 3
  const go = f.kind === 'wind' ? 0.15 : 0.2
  if (t < go) return Math.floor(t * 20) % 2
  return 2 + Math.floor((t - go) * (f.kind === 'wind' ? 24 : 16)) % 4
}

// 傳回 [動作名稱, 第幾格]；名稱與素材清單一致
export function frameOf(f, sim, clock, land = 0) {
  const { t } = f
  switch (f.state) {
    case 'attack': return [f.move, attackFrame(f)]
    case 'special': return ['special', specialFrame(f)]
    case 'ultimate': return ['ultimate', ultimateFrame(f)]
    case 'guard': return ['guard', Math.floor(clock * 5) % 2]
    case 'block': return ['block', t < 0.08 ? 0 : 1]
    case 'dash': return [f.dashDir === f.face ? 'dash' : 'back', Math.floor(t * 16) % 2]
    case 'hit': return ['hurt', (f.juggle + Math.round(f.hp)) % 2 * 2 + (t < 0.1 ? 0 : 1)]
    case 'air': return ['air', Math.floor(t * 15) % 8]
    case 'down': return ['down', t < 0.09 ? 0 : 1]
    case 'rise': return f.rollDir ? ['roll', Math.floor(t / 0.3 * 6) * f.rollDir * f.face] : ['rise', t < 0.14 ? 0 : 1]
    case 'dizzy': return ['dizzy', Math.floor(clock * 8)]
    case 'throw': return ['throw', t < 0.06 ? 0 : 1]
    case 'hold': return ['hold', t < 0.14 ? 0 : t < 0.32 ? 1 : 2]
    case 'grabbed': return ['grabbed', Math.floor(clock * 14)]
    case 'clash': return ['clash', Math.floor(clock * 18) % 2]
    case 'win': return ['win', Math.floor(clock * 9)]
    default:
  }
  if (!f.ground) return f.vy > 0 ? ['jump', f.vy > 420 ? 0 : 1] : ['fall', Math.floor(clock * 11)]
  if (f.walk) return ['walk', Math.floor(clock * 13 * f.def.speed) * f.walk * f.face]
  if (land > 0) return ['land', land > 0.06 ? 0 : 1]
  return ['idle', Math.floor(clock * (f.hp <= 25 ? 11 : 8))]
}

export function createFighter(kit, roster, id) {
  // 每位角色第一次出場時才建立自己的精靈
  const cast = {}
  const make = (kind) => {
    const sheet = roster[kind][id].sheet
    return {
      body: kit.sprite(sheet, { z: 20 + id }).show(false),
      ghosts: Array.from({ length: 6 }, () => ({ s: kit.sprite(sheet, { z: 18, lit: false }).show(false), life: 0, max: 1 }))
    }
  }
  let now = null
  let ghostAt = 0
  let ghostT = 0
  let flash = 0
  let tone = '#ffffff'
  let squash = 0
  let squashV = 0
  let land = 0
  let shake = 0
  const api = {
    x: 0, y: 0, hidden: false, front: false,
    hit(k = 1, color = '#ffffff') { flash = k; tone = color; shake = 1; squashV -= 4 },
    glow(k, color) { flash = k; tone = color },
    impulse(v) { squashV += v },
    land() { land = 0.12; squashV -= 3 },
    update(f, sim, dt, real, clock, alpha) {
      if (!cast[f.kind]) cast[f.kind] = make(f.kind)
      if (now !== cast[f.kind]) {
        if (now) { now.body.show(false); now.ghosts.forEach((g) => { g.life = 0; g.s.show(false) }) }
        now = cast[f.kind]
        now.body.show(true)
      }
      const { body, ghosts } = now
      body.show(!api.hidden)
      for (const g of ghosts) {
        if (g.life <= 0) continue
        g.life -= dt
        g.s.u.alpha.value = Math.max(0, (g.life / g.max) * 0.7)
        if (g.life <= 0) g.s.show(false)
      }
      const frozen = sim.freeze > 0
      land -= dt
      shake = Math.max(0, shake - real * 5)
      flash = Math.max(0, flash - real * 7)
      for (let left = dt; left > 1e-6; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120)
        squashV += (-squash * 500 - squashV * 24) * h
        squash += squashV * h
      }
      const sq = Math.max(0.8, Math.min(1.22, 1 + squash))
      body.u.scale.value.set(1 / Math.sqrt(sq), sq)
      body.frame(...frameOf(f, sim, clock, land))
      body.u.flip.value = f.face
      const px = f.px ?? f.x
      const py = f.py ?? f.y
      api.x = (px + (f.x - px) * alpha) / U
      api.y = (py + (f.y - py) * alpha) / U
      const hurt = ['hit', 'air', 'block'].includes(f.state)
      const jitter = (frozen && hurt) || f.state === 'clash' || shake > 0.4 ? (Math.floor(performance.now() / 16) % 2 ? 0.06 : -0.06) : 0
      body.at(api.x + jitter, api.y)
      body.mesh.renderOrder = api.front ? 32.5 : ['attack', 'special', 'ultimate', 'throw', 'hold'].includes(f.state) ? 23 : 20 + id

      const D = FIGHTERS[f.kind]
      const pulse = Math.floor(clock * 20) % 2
      if (flash > 0.05) body.flash(flash > 0.67 ? tone : '#ff3a3a', flash > 0.67 ? 0.8 : flash * 0.8)
      else if (f.chili > 0) body.flash('#ff5a1a', 0.12 + 0.14 * pulse)
      else if (f.armor > 0) body.flash('#ffd25a', 0.25)
      else if (f.state === 'ultimate') body.flash(D.glow, 0.05 + 0.12 * pulse)
      else if (f.state === 'rise') body.flash('#ffffff', 0.3 * pulse)
      else body.flash('#ffffff', 0)
      const full = f.gauge >= RULES.gauge
      const power = f.state === 'special' || f.state === 'ultimate'
      body.edge(power ? D.glow : f.chili > 0 ? '#ff7a2a' : '#ffe27a', power ? 1 : full || f.chili > 0 ? 0.5 + 0.45 * Math.sin(clock * 12) : 0)

      ghostT -= dt
      const quick = f.state === 'dash' || power || (f.state === 'attack' && FAST.has(f.move)) || (f.state === 'air' && Math.hypot(f.vx, f.vy) > 520)
      if (quick && ghostT <= 0 && dt > 0 && !frozen) {
        ghostT = 0.04
        const g = ghosts[ghostAt]
        ghostAt = (ghostAt + 1) % ghosts.length
        g.s.copy(body).show(true).flash(f.state === 'air' ? '#ffffff' : power ? D.color : TEAM[id], 0.85)
        g.life = g.max = 0.2
      }
    }
  }
  return api
}
