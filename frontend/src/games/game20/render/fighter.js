// 依模擬狀態挑選動作格，並處理閃白、殘影、壓縮回彈與受擊抖動。
import { FIGHTERS, MOVES } from '../moves.js'
import { CINE, RULES } from '../sim.js'
import { createSway, reactFrame, spread, swingFrame } from '../../../shared/pixel/swing.js'
import { TEAM, U } from './units.js'

const FAST = new Set(['rush', 'fly', 'dive', 'spin', 'hook'])
// 踉蹌：沒有把人打飛的重擊，後仰幅度比一般受擊大
export const STAGGER = new Set(['kick', 'rush', 'orb', 'beam', 'special'])

const DIVE_END = MOVES.dive.wind + MOVES.dive.live
const FIVE = new Set(['hook', 'upper', 'spin'])
function attackFrame(f) {
  const m = MOVES[f.move]
  const { t } = f
  if (f.move === 'dive') return t < m.wind ? spread(t, 0, m.wind, 0, 2) : 3 + (Math.floor(t * 20) % 2)
  if (f.move === 'airJab') return t < m.wind - 0.012 ? spread(t, 0, m.wind - 0.012, 0, 2) : t < m.wind + 0.06 ? 3 : spread(t, m.wind + 0.06, m.wind + m.live + m.rest, 4, 6)
  return swingFrame(t, m.wind - 0.012, m.wind + m.live, m.wind + m.live + m.rest, FIVE.has(f.move) ? 4 : 3)
}
// 技能與奧義的格子排在 art/pixel/brawl_skills.py；at 是打中的時刻（沒打中就用招式結束衝刺的時刻）
const loop = (t, fps, a, n) => a + (Math.floor(Math.max(0, t) * fps + 1e-6) % n)
function specialFrame(f, at) {
  const { t } = f
  if (f.kind === 'wind') return t < 0.1 ? spread(t, 0, 0.1, 0, 2) : t < 0.62 ? spread(t + 1e-6, 0.1, 0.62, 3, 22) : spread(t, 0.62, 0.84, 23, 25)
  if (f.kind === 'volt') return t < 0.2 ? spread(t, 0, 0.2, 0, 4) : t < 0.26 ? 5 : t < 0.32 ? 6 : spread(t, 0.32, 0.52, 7, 9)
  if (f.kind === 'rock') return t < 0.3 ? spread(t, 0, 0.3, 0, 4) : t < 0.37 ? 5 : t < 0.5 ? 6 : spread(t, 0.5, 0.72, 7, 9)
  if (t < 0.12) return spread(t, 0, 0.12, 0, 2)
  const hit = f.hit ? Math.min(at, 0.38) : 0.38
  if (t < hit) return loop(t - 0.12, 24, 3, 4)
  const u = t - hit
  return u < 0.07 ? 7 : u < 0.1 ? 8 : u < 0.22 ? 9 : spread(t, hit + 0.22, 0.72, 10, 12)
}
// 特寫停格時擺出聚氣動作，衣帶與光芒持續晃動；特寫結束後從聚氣接著出招
const charge = (s) => 1 + (Math.floor(s * 10) % 2)
function ultimateFrame(f, sim) {
  const { t } = f
  if (sim.cine?.id === f.id) { const s = CINE - sim.cine.t; return s < 0.07 ? 0 : charge(s) }
  if (f.kind === 'flame') {
    if (f.stage === 0) return loop(t, 16, 3, 2)
    if (f.stage === 1) return t < 0.82 ? loop(t - 0.045, 1 / 0.035, 5, 12) : t < 0.86 ? 17 : 18 // 每拳兩格：收、伸，打中時一定伸直
    return t < 0.12 ? 19 : spread(t, 0.12, 0.5, 20, 24)
  }
  if (f.kind === 'rock') {
    if (f.stage === 0) return 2
    if (f.stage === 2) return t < 0.1 ? 13 : t < 0.2 ? 14 : t < 0.26 ? 15 : t < 0.52 ? 16 : 17
    return f.vy > 260 ? loop(t, 22, 3, 6) : f.vy > 120 ? 9 : f.vy > -220 ? 10 : f.vy > -420 ? 11 : 12
  }
  if (f.kind === 'wind') return t < 0.15 ? 2 : t < 0.6 ? spread(t, 0.15, 0.6, 3, 14) : spread(t, 0.6, 0.75, 15, 17)
  return t < 0.17 ? charge(t * 2) : t < 0.2 ? 3 : t < 1.2 ? loop(t - 0.2, 16, 4, 6) : t < 1.32 ? 10 : spread(t, 1.32, 1.5, 11, 13)
}

function airFrame(f) {
  const { t } = f
  if (f.kind === 'flame') return f.stage ? spread(t, 0, 0.26, 8, 10) : t < 0.1 ? spread(t, 0, 0.1, 0, 3) : loop(t, 20, 4, 4)
  if (f.kind === 'wind') return t < 0.06 ? 0 : t < 0.46 ? loop(t - 0.06, 40, 1, 10) : spread(t, 0.46, 0.6, 11, 13)
  if (f.kind === 'volt') return t < 0.1 ? spread(t, 0, 0.1, 0, 1) : t < 0.34 ? loop(t, 14, 2, 2) : t < 0.41 ? 4 : 5
  return f.stage ? (t < 0.08 ? 6 : t < 0.2 ? 7 : 8) : t < 0.16 ? spread(t, 0, 0.16, 0, 3) : loop(t, 20, 4, 2)
}

// 連段銜接：上一招停住的姿勢直接轉進下一招（link 每組兩格），不先回待機
const LINK = ['jab1>jab2', 'jab2>hook', 'jab1>spin', 'jab2>spin', 'kick>spin']

// 傳回 [動作名稱, 第幾格]；名稱與素材清單一致。
// feel：畫面端的記憶。from 是接招前的那一招，at 是技能打中的時刻。react 是中招後的真實秒數（頓幀時照樣前進），pick 決定打頭或打肚子，big 是踉蹌，out 是剛放開防禦
export function frameOf(f, sim, clock, land = 0, feel = {}) {
  const { t } = f
  const { react = 9, pick = 0, big = false, from = '', at = 1 } = feel
  switch (f.state) {
    case 'attack':
      // 流星腳踢完：踩到地就蹲下緩衝，踢中彈起就收腿，不維持俯衝姿勢
      if (f.move === 'dive' && t >= DIVE_END) return f.ground ? ['land', spread(t, DIVE_END, DIVE_END + MOVES.dive.rest, 0, 3)] : ['jump', 2]
      {
        const link = LINK.indexOf(`${from}>${f.move}`)
        const wind = MOVES[f.move].wind - 0.012
        if (link >= 0 && t < wind * 0.7) return ['link', link * 2 + (t < wind * 0.35 ? 0 : 1)]
      }
      return [f.move, attackFrame(f)]
    case 'special': return ['special', specialFrame(f, at)]
    case 'ultimate': return ['ultimate', ultimateFrame(f, sim)]
    case 'airSkill': return ['skyArt', airFrame(f)]
    case 'burst': return ['win', 2]
    case 'guard': return t < 0.05 && !feel.blocked ? ['guardIn', t < 0.025 ? 0 : 1] : ['guard', Math.floor(clock * 5) % 2]
    case 'block': return ['block', react < 0.03 ? 0 : t < 0.07 ? 1 : spread(t, 0.07, f.stun, 2, 3)]
    case 'dash': return [f.dashDir === f.face ? 'dash' : 'back', t < 0.03 ? 0 : t < 0.14 ? 1 : t < 0.18 ? 2 : 3]
    case 'hit': {
      // 先歪、再甩到最遠停住，剩下的硬直慢慢站穩；連打時不會倒帶
      const stun = Math.min(f.stun, 0.7)
      return big ? ['stagger', reactFrame(react, t, stun, 6)] : ['hurt', pick * 5 + reactFrame(react, t, stun)]
    }
    case 'air': return t < 0.12 && !feel.tumble ? ['launch', t < 0.05 ? 0 : t < 0.085 ? 1 : 2] : ['air', Math.floor(Math.max(0, t - (feel.tumble ? 0 : 0.12)) * 30) % 16]
    case 'down': return ['down', t < 0.05 ? 0 : t < 0.14 ? 1 : t < 0.2 ? 2 : 3]
    case 'rise': return f.rollDir ? ['roll', Math.floor((t / 0.3) * 12) * f.rollDir * f.face] : ['rise', spread(t, 0, 0.3, 0, 4)]
    case 'dizzy': return ['dizzy', Math.floor(clock * 8)]
    case 'throw': return ['throw', t < 0.03 ? 0 : t < 0.06 ? 1 : t < 0.3 ? 2 : 3]
    case 'hold': return ['hold', t < 0.1 ? 0 : spread(t, 0.1, 0.42, 1, 5)]
    case 'grabbed': return ['grabbed', Math.floor(clock * 14)]
    case 'clash': return ['clash', Math.floor(clock * 18) % 2]
    case 'win': return ['win', Math.floor(clock * 9)]
    default:
  }
  if (feel.slam > 0) return ['hold', feel.slam > 0.1 ? 5 : 6]
  if (!f.ground) return f.vy > 0 ? ['jump', f.vy > 720 ? 0 : f.vy > 420 ? 1 : f.vy > 180 ? 2 : 3] : ['fall', Math.floor(clock * 11)]
  if (feel.out > 0) return ['guardIn', feel.out > 0.035 ? 1 : 0]
  if (f.walk) return ['walk', Math.floor(clock * 26 * f.def.speed) * f.walk * f.face]
  if (land > 0) return ['land', spread(0.14 - land, 0, 0.14, 0, 3)]
  return ['idle', Math.floor(clock * (f.hp <= 25 ? 11 : 8))]
}

export function createFighter(kit, roster, id) {
  // 每位角色第一次出場時才建立自己的精靈
  const cast = {}
  const make = (kind) => {
    const sheet = roster[kind][id].sheet
    return {
      body: kit.sprite(sheet, { z: 20 + id }).show(false),
      ghosts: Array.from({ length: 9 }, () => ({ s: kit.sprite(sheet, { z: 18, lit: false }).show(false), life: 0, max: 1 }))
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
  const sway = createSway()
  let was = ''
  const feel = { react: 9, pick: 0, big: false, tumble: false, blocked: false, out: 0, slam: 0, from: '', at: 1 }
  let last = ''
  let lastT = 0
  const api = {
    x: 0, y: 0, hidden: false, front: false,
    hit(k = 1, color = '#ffffff') { flash = k; tone = color; shake = 1; squashV -= 4 },
    // 中招：依高度決定打頭或打肚子，並往受力方向甩
    react({ dir = 1, k = 0.5, high = false, move = '', heavy = false } = {}) {
      Object.assign(feel, { react: 0, pick: high ? 0 : 1, big: heavy && STAGGER.has(move) })
      sway.push(dir * (2.4 + k * 5))
    },
    slam() { feel.slam = 0.2 },
    glow(k, color) { flash = k; tone = color },
    impulse(v) { squashV += v },
    land() { land = 0.14; squashV -= 3 },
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
      feel.react += real
      feel.out -= dt
      feel.slam -= dt
      if (f.state !== was) {
        feel.tumble = f.state === 'air' && was === 'grabbed'
        feel.blocked = was === 'block'
        if ((was === 'guard' || was === 'block') && f.state === 'free') feel.out = 0.07
        if (f.state !== 'free') feel.slam = 0
        was = f.state
      }
      // 同一招連按會重頭算時間，所以用時間倒退來判斷換了一招
      const move = f.state === 'attack' ? f.move : ''
      if (move !== last || f.t < lastT) { feel.from = last; last = move }
      lastT = f.t
      feel.at = f.state === 'special' && f.hit ? Math.min(feel.at, f.t) : 9
      shake = Math.max(0, shake - real * 5)
      flash = Math.max(0, flash - real * 7)
      for (let left = dt; left > 1e-6; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120)
        squashV += (-squash * 500 - squashV * 24) * h
        squash += squashV * h
      }
      const lean = sway.step(dt)
      const sq = Math.max(0.8, Math.min(1.22, 1 + squash))
      body.u.scale.value.set(1 / Math.sqrt(sq), sq)
      body.frame(...frameOf(f, sim, clock, land, feel))
      body.u.flip.value = f.face
      const px = f.px ?? f.x
      const py = f.py ?? f.y
      api.x = (px + (f.x - px) * alpha) / U
      api.y = (py + (f.y - py) * alpha) / U
      // 頓幀時的抖動由大變小；角色以腳為軸往受力方向傾斜再彈回
      const jitter = (frozen && ['hit', 'air', 'block'].includes(f.state)) || f.state === 'clash' ? Math.sin(performance.now() * 0.19) * (0.03 + 0.06 * shake) : 0
      body.u.rot.value = ['hit', 'block', 'dizzy', 'free', 'guard'].includes(f.state) ? -lean : 0
      body.at(api.x + jitter + (f.state === 'hit' ? lean * 0.35 : 0), api.y)
      body.mesh.renderOrder = api.front ? 32.5 : ['attack', 'special', 'airSkill', 'burst', 'ultimate', 'throw', 'hold'].includes(f.state) ? 23 : 20 + id

      const D = FIGHTERS[f.kind]
      const pulse = Math.floor(clock * 20) % 2
      if (flash > 0.05) body.flash(flash > 0.67 ? tone : '#ff3a3a', flash > 0.67 ? 0.8 : flash * 0.8)
      else if (f.chili > 0) body.flash('#ff5a1a', 0.12 + 0.14 * pulse)
      else if (f.armor > 0) body.flash('#ffd25a', 0.25)
      else if (f.state === 'ultimate') body.flash(D.glow, 0.05 + 0.12 * pulse)
      else if (f.state === 'rise') body.flash('#ffffff', 0.3 * pulse)
      else body.flash('#ffffff', 0)
      const full = f.gauge >= RULES.gauge
      const power = ['special', 'airSkill', 'burst', 'ultimate'].includes(f.state)
      body.edge(power ? D.glow : f.chili > 0 ? '#ff7a2a' : '#ffe27a', power ? 1 : full || f.chili > 0 ? 0.5 + 0.45 * Math.sin(clock * 12) : 0)

      ghostT -= dt
      const quick = f.state === 'dash' || power || (f.state === 'attack' && (FAST.has(f.move) || feel.from)) || (f.state === 'air' && Math.hypot(f.vx, f.vy) > 520)
      if (quick && ghostT <= 0 && dt > 0 && !frozen) {
        ghostT = power ? 0.03 : 0.036
        const g = ghosts[ghostAt]
        ghostAt = (ghostAt + 1) % ghosts.length
        g.s.copy(body).show(true).flash(f.state === 'air' ? '#ffffff' : power ? (ghostAt % 2 ? D.color : D.glow) : ghostAt % 2 ? TEAM[id] : D.color, 0.85)
        g.life = g.max = power ? 0.26 : 0.2
      }
    }
  }
  return api
}
