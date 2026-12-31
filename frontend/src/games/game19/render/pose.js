// 依模擬狀態挑選角色的動作格。不碰畫面，可直接用 Node 測試；格子順序要和 art/pixel/isle_moves.py 一致。
import { DASH, MOVES, SUPER, THROW } from '../sim.js'
import { reactFrame, spread, swingFrame } from '../../../shared/pixel/swing.js'
import { SWING } from './clips.js'

const LAND = 0.16
const FLIP = 0.36
const SKID = 0.2
const PARRY = 0.3
// 連段銜接：上一招停住的姿勢直接轉進下一招（link 每組兩格），不先回待機
const LINK = { jab2: ['jab1', 0], jab3: ['jab2', 2] }

// 畫面端的記憶：各種短暫動作經過的秒數，9 代表已經結束
export function createFeel() {
  let was = ''
  let last = ''
  let lastT = 0
  let speed = 0
  const feel = {
    react: 9, // 中招後的真實秒數，頓幀時照樣前進
    head: true, land: 9, flip: 9, skid: 9, turn: 9, block: 9, parry: 9, out: 9,
    run: 0, runT: 0, // 跑步的格數與起跑後的秒數
    from: '', // 接招前的那一招
    charged: false, lying: false,
    step(f, dt, frozen = false) {
      const real = frozen ? dt / 0.35 : dt
      for (const k of ['land', 'flip', 'skid', 'turn', 'block', 'parry', 'out']) feel[k] += dt
      feel.react += real
      if (f.state !== was) {
        feel.charged = was === 'charge' && f.state === 'attack'
        feel.lying = was === 'down'
        if (was === 'guard' && f.state === 'free') feel.out = 0
        was = f.state
      }
      // 連段時狀態一直是 attack，所以連同時間倒退來判斷換了一招
      const move = f.state === 'attack' ? f.move : ''
      if (move !== last || f.t < lastT) { feel.from = last; last = move }
      lastT = f.t
      const now = Math.abs(f.vx)
      const rolling = f.state === 'free' && !!f.ground
      feel.run += now * dt * 5
      feel.runT = rolling && now > 0.9 && f.vx * f.facing > 0 ? feel.runT + dt : 0
      if (!rolling || now > speed + 0.05) feel.skid = 9
      else if (speed > 6.5 && now < speed - 0.3 && f.vx * f.facing > 0) feel.skid = 0
      if (rolling && f.vx * f.facing < -1) feel.turn = 0
      speed = now
    }
  }
  return feel
}

function attackFrame(f, feel) {
  const { t, move } = f
  const m = MOVES[move]
  if (move === 'spin') return t < m.start ? spread(t, 0, m.start, 0, 1) : t < m.start + m.active ? spread(t, m.start, m.start + m.active, 2, 13) : spread(t, m.start + m.active, m.start + m.active + m.end, 14, 16)
  if (move === 'spike') return t < m.start ? spread(t, 0, m.start, 0, 2) : 3 + (Math.floor(t * 20) % 2)
  const [wind, rest] = SWING[move]
  const skip = feel.charged || feel.from ? 2 : 0
  return swingFrame(t, m.start - 0.008, m.start + Math.max(m.active, 0.08), m.start + m.active + m.end, wind, skip, rest)
}

function groundFrame(f, time, feel) {
  const speed = Math.abs(f.vx)
  if (feel.parry < PARRY && speed < 4) return ['parry', spread(feel.parry, 0, PARRY, 0, 4)]
  if (feel.out < 0.07) return ['guardIn', feel.out < 0.035 ? 1 : 0]
  // 反方向推：先壓低煞車再衝出去
  if (f.vx * f.facing < -1) return ['turn', speed > 5 ? 0 : speed > 2.4 ? 1 : 2]
  if (feel.turn < 0.05 && speed <= 0.9) return ['turn', 2]
  if (feel.skid < SKID) return ['skid', spread(feel.skid, 0, SKID, 0, 3)]
  if (speed > 0.9) return feel.runT < 0.07 ? ['runIn', feel.runT < 0.035 ? 0 : 1] : ['run', Math.floor(feel.run)]
  if (feel.land < LAND) return ['land', spread(feel.land, 0, LAND, 0, 3)]
  if (f.ground.half - Math.abs(f.x - f.ground.x) < 0.3) return ['teeter', Math.floor(time * 12)]
  return ['idle', Math.floor(time * (f.damage > 90 ? 15 : 10))]
}

function airFrame(f, time, feel) {
  const { vy } = f
  if (feel.flip < FLIP) return ['flip', spread(feel.flip, 0, FLIP, 0, 11)]
  if (vy > 3) return ['jump', vy > 13 ? 0 : vy > 10 ? 1 : vy > 6.5 ? 2 : 3]
  if (vy > -7) return ['apex', vy > -0.5 ? 0 : vy > -4 ? 1 : 2]
  return ['fall', Math.floor(time * 11)]
}

// 傳回 [圖集動作, 第幾格]。cine 是必殺技特寫中
export function frameOf(f, time, feel, { win = false, cine = false } = {}) {
  const { t, id } = f
  if (win) return ['win', Math.floor(time * 9)]
  switch (f.state) {
    case 'dash': return f.dashAir ? ['roll', Math.floor((t / DASH.airTime) * 12)] : ['dash', Math.floor(time * 20)]
    // 抓住舉起，再順勢甩出去
    case 'throw': return ['lift', spread(t, 0, THROW.hold * 0.7, 0, 3)]
    case 'throwEnd': return ['toss', ({ up: 4, down: 8 }[f.aim] ?? 0) + (t < 0.025 ? 0 : t < 0.09 ? 1 : t < 0.14 ? 2 : 3)]
    case 'attack': {
      if (!MOVES[f.move]) return ['idle', 0]
      const [from, at] = LINK[f.move] ?? []
      const turnIn = MOVES[f.move].start * 0.55
      if (from && feel.from === from && t < turnIn) return ['link', at + (t < turnIn / 2 ? 0 : 1)]
      return [f.move, attackFrame(f, feel)]
    }
    case 'land': return ['spike', spread(t, 0, MOVES.spike.end, 5, 7)]
    case 'charge': return t < 0.09 ? ['chargeIn', spread(t, 0, 0.09, 0, 2)] : ['charge', Math.floor(time * (10 + f.charge * 14))]
    case 'guard':
      if (feel.block < 0.2) return ['block', spread(feel.block, 0, 0.2, 0, 2)]
      return t < 0.05 ? ['guardIn', t < 0.025 ? 0 : 1] : ['guard', Math.floor(time * 6)]
    case 'hitstun':
      // 被打飛：先折起身子，再翻轉飛出去
      if (f.launch > 13) return t < 0.1 ? ['launch', spread(t, 0.03, 0.1, 0, 2)] : ['fly', Math.floor((t - 0.1) * (24 + f.launch * 0.7))]
      return ['hurt', (feel.head ? 0 : 5) + reactFrame(feel.react, t, f.stun)]
    case 'caught': return ['caught', Math.floor(time * 26)]
    case 'down': return ['down', t < 0.05 ? 0 : t < 0.14 ? 1 : t < 0.2 ? 2 : 3]
    case 'getup': return f.roll ? ['roll', Math.floor((t / 0.26) * 12) * f.roll * f.facing] : feel.lying ? ['stand', spread(t, 0, 0.26, 0, 5)] : ['land', spread(t, 0, 0.26, 0, 3)]
    case 'hang': return ['hang', Math.floor(time * 8)]
    case 'climb': return ['climb', spread(t, 0, 0.24, 0, 5)]
    case 'dizzy': return ['dizzy', Math.floor(time * 14)]
    case 'super': {
      // 特寫時先聚氣，特寫結束才衝出去或推掌
      const c = SUPER.beam
      if (id === 0) return cine ? ['charge', Math.floor(time * 16)] : ['dash', Math.floor(time * 20)]
      return t < c.start - 0.04 ? ['cast', Math.floor(time * 14)] : t < c.start ? ['castOut', 0] : ['beam', Math.floor(time * 16)]
    }
    case 'superHit': {
      // 每一斬兩格：揮出、帶過。最後把劍拉到身後蓄力
      const c = SUPER.rush
      const end = c.hits * c.gap
      return t > end ? ['finish', t < end + 0.07 ? 0 : 1] : ['rush', Math.floor((t * 2) / c.gap) % 16]
    }
    case 'superEnd':
      if (id === 0) return f.whiff ? ['skid', spread(t, 0, SUPER.rush.end, 0, 3)] : ['finish', t < 0.04 ? 2 : t < 0.1 ? 3 : t < 0.17 ? 4 : t < 0.24 ? 5 : 6]
      return ['finish', spread(t, 0, f.whiff ? SUPER.rush.end : 0.3, 0, 3)]
    case 'perch': return ['idle', Math.floor(time * 10)]
    default:
  }
  return f.ground ? groundFrame(f, time, feel) : airFrame(f, time, feel)
}
