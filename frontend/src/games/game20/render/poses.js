// 動作資料：每個姿勢是一組座標（面向右、腳底為原點、y 往上為負），畫面層再補間。
// hN / hF 是近側與遠側的手，fN / fF 是腳，lean 是軀幹前傾，head 是頭的位移與傾斜。
import { MOVES } from '../moves.js'

const P = (o) => ({ hip: [0, -30], lean: 0.08, head: [2, 0, 0], hN: [20, -44], hF: [30, -54], fN: [-13, 0], fF: [15, 0], aN: 0, aF: 0, rot: 0, sx: 1, sy: 1, big: 0, bigFoot: 0, face: 'calm', ...o })

export const IDLE = P({})
const GUARD = P({ hip: [-4, -27], lean: -0.06, head: [-1, 5, -0.05], hN: [21, -62], hF: [27, -72], fN: [-19, 0], fF: [15, 0], face: 'tense' })
const HURT = [
  P({ hip: [-6, -29], lean: -0.42, head: [-9, 2, -0.4], hN: [2, -34], hF: [24, -66], fN: [-20, 0], fF: [12, 0], face: 'hurt' }),
  P({ hip: [-10, -27], lean: 0.6, head: [8, 9, 0.35], hN: [10, -30], hF: [16, -28], fN: [-19, 0], fF: [9, 0], face: 'hurt' })
]

// 每招三格：蓄勢、命中、收招
const KEYS = {
  jab1: [P({ hip: [-3, -29], lean: -0.05, hN: [2, -48], hF: [16, -56] }), P({ hip: [8, -28], lean: 0.24, hF: [70, -62], hN: [6, -48], fN: [-19, 0], fF: [23, 0], big: 0.35, face: 'fierce' }), P({ hF: [40, -56] })],
  jab2: [P({ hip: [0, -28], lean: -0.1, hN: [-12, -50], hF: [24, -58] }), P({ hip: [12, -27], lean: 0.36, hN: [76, -62], hF: [8, -56], fN: [-21, 0], fF: [26, 0], big: 0.45, face: 'fierce' }), P({ hN: [42, -52], lean: 0.18 })],
  hook: [P({ hip: [-7, -25], lean: -0.34, hN: [-32, -44], hF: [26, -60], head: [-4, 3, -0.12], face: 'fierce' }), P({ hip: [17, -27], lean: 0.5, hN: [80, -72], hF: [-6, -46], aN: -18, fN: [-26, 0], fF: [30, 0], big: 1, head: [7, 2, 0.12], face: 'shout' }), P({ hip: [12, -27], lean: 0.42, hN: [48, -92], hF: [0, -48], fN: [-22, 0], fF: [27, 0], face: 'fierce' })],
  kick: [P({ hip: [-4, -31], lean: -0.12, fF: [16, -26], hN: [-4, -52], hF: [18, -66] }), P({ hip: [4, -34], lean: -0.36, fF: [88, -52], fN: [-9, 0], hN: [-18, -50], hF: [12, -72], bigFoot: 0.5, face: 'fierce' }), P({ fF: [36, -22], lean: -0.12, hip: [2, -32] })],
  spin: [P({ hip: [-4, -28], lean: 0.3, rot: -0.2, sx: -1, fN: [-20, -8], hN: [-20, -40], hF: [18, -48], face: 'fierce' }), P({ hip: [6, -38], lean: -0.6, fN: [94, -70], fF: [-3, 0], hN: [-32, -56], hF: [-24, -74], bigFoot: 1, face: 'shout' }), P({ hip: [6, -32], lean: -0.1, fN: [40, -14], fF: [-6, 0], face: 'fierce' })],
  upper: [P({ hip: [-2, -18], lean: 0.4, head: [6, 8, 0.1], hN: [-8, -20], hF: [24, -46], face: 'fierce' }), P({ hip: [8, -40], lean: 0.02, sy: 1.1, hN: [30, -138], hF: [-8, -42], aN: 10, fN: [-14, -8], fF: [22, -22], head: [2, -4, -0.22], big: 1, face: 'shout' }), P({ hip: [4, -36], hN: [22, -112], hF: [-4, -46], fN: [-14, 0], fF: [14, -8], face: 'fierce' })],
  sweep: [P({ hip: [-10, -20], lean: 0.34, head: [2, 10, 0], fF: [4, -4], hN: [-18, -8], hF: [20, -42] }), P({ hip: [-8, -17], lean: -0.34, head: [-4, 9, -0.05], fF: [94, -7], fN: [-22, 0], hN: [-38, -8], hF: [8, -50], bigFoot: 0.8, face: 'fierce' }), P({ hip: [-6, -21], fF: [44, 0], lean: 0.05, head: [0, 7, 0] })],
  rush: [P({ hip: [-8, -26], lean: 0.24, hN: [-22, -42], hF: [18, -52], face: 'fierce' }), P({ hip: [18, -25], lean: 0.7, hN: [54, -66], hF: [30, -48], aN: 26, fN: [-34, 0], fF: [34, 0], head: [4, 4, 0.05], big: 0.5, face: 'shout' }), P({ hip: [10, -27], lean: 0.36, hN: [34, -54] })],
  fly: [P({ hip: [-4, -24], lean: 0.3, fN: [-12, -4], fF: [10, -8], face: 'fierce' }), P({ hip: [0, -44], lean: -0.62, fF: [84, -44], fN: [2, -24], hN: [-36, -56], hF: [-12, -86], bigFoot: 1, face: 'shout' }), P({ hip: [0, -34], fF: [34, -10], fN: [-10, -4], lean: 0 })],
  airJab: [P({ hip: [0, -34], fN: [-16, -14], fF: [14, -20], hN: [-14, -52] }), P({ hip: [4, -34], lean: 0.44, hN: [70, -44], hF: [-8, -58], fN: [-22, -18], fF: [8, -24], big: 0.6, face: 'fierce' }), P({ hip: [0, -34], hN: [34, -44], fN: [-14, -12], fF: [12, -16] })],
  dive: [P({ hip: [-4, -42], lean: 0.2, fN: [-2, -28], fF: [16, -30], hN: [-20, -70], hF: [14, -82] }), P({ hip: [-6, -48], lean: -0.34, fF: [48, -4], fN: [-6, -30], hN: [-40, -72], hF: [-22, -92], bigFoot: 0.9, face: 'shout' }), P({ hip: [0, -34], fF: [20, -4] })]
}

const lerp = (a, b, t) => a + (b - a) * t
const out3 = (t) => 1 - (1 - t) ** 3
const inOut = (t) => t * t * (3 - 2 * t)
const c01 = (t) => Math.max(0, Math.min(1, t))
export function mix(a, b, t) {
  const o = {}
  for (const k in b) {
    const p = a[k]
    const q = b[k]
    o[k] = Array.isArray(q) ? q.map((v, i) => lerp(p[i], v, t)) : typeof q === 'number' ? lerp(p, q, t) : q
  }
  return o
}
function keyed(keys, a, b, c, t) {
  if (t < a) return mix(IDLE, keys[0], out3(t / a))
  if (t < a + b) return mix(keys[0], keys[1], out3(c01((t - a) / 0.03)))
  const u = (t - a - b) / c
  return u < 0.45 ? mix(keys[1], keys[2], inOut(u / 0.45)) : mix(keys[2], IDLE, inOut(c01((u - 0.45) / 0.55)))
}

// 依模擬狀態決定目標姿勢；snap 為 true 表示不要平滑（招式瞬間要俐落）
export function poseOf(f, sim, clock) {
  const t = f.t
  const still = (p, o) => ({ pose: { ...p, ...o }, rate: 22 })
  switch (f.state) {
    case 'attack': {
      const m = MOVES[f.move]
      return { pose: keyed(KEYS[f.move], m.wind, m.live, m.rest, t), rate: 60 }
    }
    case 'guard': return { pose: mix(GUARD, { ...GUARD, hip: [-4, -28 + Math.sin(clock * 5)] }, 1), rate: 40 }
    case 'block': return still(GUARD, { hip: [-9, -25], lean: -0.2, head: [-5, 7, -0.12], face: 'hurt' })
    case 'dash': return t < 0.02 || f.dashDir === f.face
      ? still(IDLE, { hip: [10, -25], lean: 0.6, head: [6, 4, 0.04], hN: [-26, -38], hF: [-14, -52], fN: [-34, -8], fF: [24, -2], face: 'fierce' })
      : still(IDLE, { hip: [-6, -32], lean: -0.34, hN: [22, -52], hF: [34, -62], fN: [-20, -12], fF: [22, -6], face: 'tense' })
    case 'hit': return { pose: HURT[f.id ^ (Math.round(f.stats.dealt) & 1)], rate: 45 }
    case 'air': {
      const spin = f.juggle > 0 ? -1.35 - Math.max(-0.7, Math.min(0.7, f.vy / 900)) * -0.7 : -1.3
      return still(HURT[0], { hip: [0, -36], rot: spin, lean: -0.3, head: [-4, 0, -0.3], hN: [30, -70], hF: [18, -88], fN: [20, -8], fF: [30, -22], face: 'hurt' })
    }
    case 'down': return still(IDLE, { hip: [-6, -10], rot: -1.5, lean: -0.05, head: [0, 0, 0], hN: [-14, -40], hF: [20, -58], fN: [-8, 14], fF: [12, 12 - 14 * Math.exp(-t * 9)], sy: 1, face: f.hp <= 0 ? 'ko' : 'hurt' })
    case 'rise': return f.rollDir
      ? { pose: { ...IDLE, hip: [0, -22], lean: 0.9, head: [6, 12, 0.5], hN: [18, -18], hF: [22, -22], fN: [-8, -8], fF: [10, -10], rot: f.rollDir * f.face * (t / 0.3) * Math.PI * 2, face: 'tense' }, rate: 70 }
      : still(IDLE, { hip: [-4, -18], lean: 0.5, head: [5, 10, 0.1], hN: [20, -6], hF: [26, -30], face: 'tense' })
    case 'dizzy': return still(IDLE, { hip: [Math.sin(clock * 5) * 7, -28], lean: Math.sin(clock * 5 + 0.6) * 0.24, head: [Math.sin(clock * 5 + 1.2) * 8, 3, Math.sin(clock * 5) * 0.3], hN: [-14, -26], hF: [22, -26], face: 'dizzy' })
    case 'throw': return { pose: { ...IDLE, hip: [10, -28], lean: 0.4, hN: [t > 0.2 ? 30 : 60, -58], hF: [t > 0.2 ? 34 : 66, -66], fN: [-22, 0], fF: [26, 0], big: 0.3, face: 'fierce' }, rate: 40 }
    case 'hold': return still(IDLE, { hip: [t > 0.25 ? -8 : 6, -26], lean: t > 0.25 ? -0.3 : 0.2, hN: [38, t > 0.25 ? -84 : -56], hF: [42, t > 0.25 ? -92 : -62], fN: [-22, 0], fF: [20, 0], face: 'fierce' })
    case 'grabbed': return still(HURT[1], { hip: [0, t > 0.25 ? -58 : -34], lean: 0.2, rot: t > 0.25 ? -0.5 : 0, fN: [-12, t > 0.25 ? -30 : -4], fF: [10, t > 0.25 ? -34 : -6] })
    case 'clash': {
      const j = Math.sin(clock * 70 + f.id * 2) * 2
      return { pose: { ...IDLE, hip: [6 + j, -25], lean: 0.5, head: [2, 4, -0.05], hN: [40 + j, -62], hF: [38 + j, -74], fN: [-32, 0], fF: [20, 0], big: 0.9, face: 'shout' }, rate: 60 }
    }
    case 'win': {
      const b = Math.abs(Math.sin(clock * 6))
      return still(IDLE, { hip: [0, -30 - b * 14], lean: 0, head: [0, -2, Math.sin(clock * 6) * 0.08], hN: [22, -122 - b * 10], hF: [-20, -44], fN: [-14, -b * 12], fF: [14, -b * 12], big: 0.4, face: 'happy' })
    }
    case 'special': return specialPose(f, t)
    case 'ultimate': return ultimatePose(f, sim, t)
    default:
  }
  if (sim.phase === 'ko' && sim.roundWinner === 1 - f.id) return still(IDLE, { hip: [-2, -24], lean: 0.44, head: [6, 10, 0.3], hN: [4, -14], hF: [18, -14], face: 'sad' })
  if (!f.ground) return still(IDLE, f.vy > 0
    ? { hip: [0, -36], lean: 0.12, fN: [-12, -12], fF: [14, -24], hN: [-20, -66], hF: [30, -72], sy: 1.06, face: 'tense' }
    : { hip: [0, -34], lean: 0.05, fN: [-15, -4], fF: [16, -10], hN: [-26, -72], hF: [34, -76], face: 'tense' })
  if (f.walk) {
    const w = clock * 13 * f.def.speed
    const s = Math.sin(w) * f.walk * f.face
    return { pose: { ...IDLE, hip: [2, -30 - Math.abs(Math.cos(w)) * 4], lean: 0.18 * f.walk * f.face, fN: [s * 22, -Math.max(0, Math.cos(w)) * 13], fF: [-s * 22 + 4, -Math.max(0, -Math.cos(w)) * 13], hN: [18 - s * 13, -44], hF: [26 + s * 13, -52] }, rate: 45 }
  }
  const b = Math.sin(clock * 5.4 + f.id)
  const tired = f.hp <= 25
  return { pose: { ...IDLE, hip: [0, -29 + b * 1.6], lean: tired ? 0.3 : 0.08, head: [2 + (tired ? 3 : 0), b * 1.4 + (tired ? 4 : 0), tired ? 0.08 : 0], hN: [20, -43 + b * 2.6], hF: [31, -54 + b * 2.2], face: tired ? 'tired' : sim.phase === 'ready' ? 'fierce' : 'calm' }, rate: 20 }
}

function specialPose(f, t) {
  if (f.kind === 'flame') return { pose: t < 0.12 ? { ...KEYS.hook[0], big: 0.6 } : t < 0.5 ? { ...KEYS.rush[1], hN: [84, -60], aN: 0, big: 1.7 } : mix(KEYS.hook[2], IDLE, c01((t - 0.5) / 0.22)), rate: 60 }
  if (f.kind === 'wind') {
    if (t < 0.1) return { pose: KEYS.spin[0], rate: 60 }
    if (t < 0.64) {
      const a = ((t - 0.1) / 0.26) * Math.PI * 2
      const c = Math.cos(a)
      return { pose: { ...IDLE, hip: [0, -46], lean: 0.05, sx: Math.abs(c) < 0.2 ? Math.sign(c || 1) * 0.2 : c, fN: [86, -56], fF: [-4, -14], hN: [-34, -84], hF: [34, -88], bigFoot: 0.9, face: 'shout' }, rate: 200 }
    }
    return { pose: mix(KEYS.spin[2], IDLE, c01((t - 0.64) / 0.2)), rate: 50 }
  }
  if (f.kind === 'volt') return { pose: t < 0.2 ? { ...IDLE, hip: [-7, -25], lean: -0.22, hN: [-24, -50], hF: [-18, -58], big: 0.4, face: 'fierce' } : t < 0.36 ? { ...IDLE, hip: [11, -27], lean: 0.38, hN: [64, -56], hF: [66, -68], fN: [-26, 0], fF: [26, 0], big: 0.8, face: 'shout' } : mix(KEYS.jab2[2], IDLE, c01((t - 0.36) / 0.16)), rate: 55 }
  return { pose: t < 0.3 ? { ...IDLE, hip: [-4, -36], lean: -0.36, hN: [-10, -128], hF: [10, -134], big: 1.2, face: 'fierce' } : t < 0.5 ? { ...IDLE, hip: [8, -18], lean: 0.95, head: [8, 8, 0.2], hN: [48, -6], hF: [54, -8], fN: [-24, 0], fF: [20, 0], big: 1.6, face: 'shout' } : mix({ ...IDLE, hip: [4, -22], lean: 0.6 }, IDLE, c01((t - 0.5) / 0.22)), rate: 55 }
}

function ultimatePose(f, sim, t) {
  if (sim.cine) return { pose: { ...IDLE, hip: [-4, -24], lean: -0.12, head: [0, 2, -0.06], hN: [-22, -50], hF: [24, -64], fN: [-24, 0], fF: [22, 0], big: 0.8, face: 'fierce' }, rate: 24 }
  if (f.kind === 'flame') {
    if (f.stage === 0) return { pose: { ...KEYS.rush[1], hN: [70, -60], aN: 0, big: 1.4 }, rate: 60 }
    if (f.stage === 1) {
      if (t > 0.88) return { pose: { ...KEYS.hook[0], big: 1.6 }, rate: 50 }
      const k = Math.floor(t / 0.035) % 4
      const y = -40 - ((Math.floor(t / 0.07) * 23) % 50)
      return { pose: { ...IDLE, hip: [11, -27], lean: 0.34, hN: k < 2 ? [76, y] : [6, -50], hF: k < 2 ? [10, -56] : [74, y - 8], fN: [-24, 0], fF: [28, 0], big: 0.9, face: 'shout' }, rate: 200 }
    }
    return { pose: t < 0.28 ? { ...KEYS.hook[1], big: 1.8 } : KEYS.hook[2], rate: 55 }
  }
  if (f.kind === 'wind') {
    const a = t * 22
    return { pose: t < 0.4 ? { ...IDLE, sx: Math.abs(Math.cos(a)) < 0.2 ? 0.2 : Math.cos(a), hip: [0, -32], hN: [44, -80], hF: [-44, -84], face: 'shout' } : { ...KEYS.jab2[1], hN: [62, -74], hF: [58, -88] }, rate: t < 0.4 ? 200 : 40 }
  }
  if (f.kind === 'volt') return { pose: t < 0.2 ? { ...IDLE, hip: [-9, -23], lean: -0.26, hN: [-26, -48], hF: [-20, -58], big: 0.8, face: 'fierce' } : t < 1.2 ? { ...IDLE, hip: [2 + Math.sin(t * 90) * 1.5, -25], lean: 0.22, hN: [58, -68], hF: [58, -82], fN: [-32, 0], fF: [24, 0], big: 1, face: 'shout' } : mix(KEYS.jab2[2], IDLE, c01((t - 1.2) / 0.3)), rate: 55 }
  if (f.stage < 2) return { pose: f.vy > 0 ? { ...IDLE, hip: [0, -38], sy: 1.1, hN: [-14, -130], hF: [14, -136], fN: [-14, -18], fF: [14, -26], big: 1.4, face: 'fierce' } : { ...IDLE, hip: [0, -30], lean: 0.6, hN: [30, 0], hF: [40, -4], fN: [-26, -34], fF: [-6, -40], big: 2, face: 'shout' }, rate: 40 }
  return { pose: { ...IDLE, hip: [4, -17], lean: 0.95, head: [8, 8, 0.15], hN: [44, -4], hF: [52, -6], fN: [-26, 0], fF: [18, 0], big: t < 0.3 ? 2 : 0.4, face: 'fierce' }, rate: 40 }
}
