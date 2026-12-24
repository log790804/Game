// 樂器音色：用數學合成出每個音的波形（撥弦、鋼琴、弦樂、銅管、鼓組），不含任何錄音。
// 純計算，不碰音訊裝置，所以可以在測試裡直接檢查。
import { createRandom } from '../../shared/arcade/core.js'

export const RATE = 32000
const TAU = Math.PI * 2
const hz = (m) => 440 * 2 ** ((m - 69) / 12)

function finish(chans, peak = 0.9) {
  let top = 1e-6
  for (const c of chans) for (const v of c) top = Math.max(top, Math.abs(v))
  for (const c of chans) {
    const n = c.length
    const fade = Math.min(n, 500)
    for (let i = 0; i < n; i += 1) c[i] = (c[i] / top) * peak * (i > n - fade ? (n - i) / fade : 1)
  }
  return chans
}

// 多個衰減的正弦泛音；parts：[頻率倍數, 音量, 衰減秒數]
function partials(f, secs, parts, rnd, knock = 0) {
  const n = Math.floor(secs * RATE)
  const out = new Float32Array(n)
  for (const [ratio, amp, decay] of parts) {
    const w = (TAU * f * ratio) / RATE
    if (f * ratio > RATE * 0.45) continue
    // 用遞迴算正弦，比每點呼叫 sin 快很多
    const k = 2 * Math.cos(w)
    const fall = Math.exp(-1 / (decay * RATE))
    const ph = rnd() * TAU
    let a = Math.sin(ph - w)
    let b = Math.sin(ph)
    let g = amp
    for (let i = 0; i < n; i += 1) { out[i] += b * g; const c = k * b - a; a = b; b = c; g *= fall }
  }
  const soft = RATE * 0.0015
  let lp = 0
  for (let i = 0; i < n; i += 1) {
    if (i < soft) out[i] *= i / soft
    if (knock && i < RATE * 0.03) { lp += ((rnd() * 2 - 1) - lp) * 0.35; out[i] += lp * knock * (1 - i / (RATE * 0.03)) ** 2 }
  }
  return out
}

// 撥弦：雜訊在延遲線裡循環衰減，bright 越大越亮、sustain 越大越長
function pluck(f, secs, { bright, sustain, pick = 0.2 }, rnd) {
  const n = Math.floor(secs * RATE)
  const out = new Float32Array(n)
  const period = RATE / f
  const size = Math.floor(period - 0.5)
  const frac = period - 0.5 - size
  const all = (1 - frac) / (1 + frac) // 分數延遲，音才會準
  const line = new Float32Array(size)
  let lp = 0
  for (let i = 0; i < size; i += 1) { lp += ((rnd() * 2 - 1) - lp) * bright; line[i] = lp }
  const comb = Math.max(1, Math.floor(size * pick))
  const src = line.slice()
  for (let i = 0; i < size; i += 1) line[i] = src[i] - src[(i + size - comb) % size]
  const loss = 0.001 ** (1 / (f * sustain))
  let prev = 0
  let x1 = 0
  let y1 = 0
  for (let i = 0, p = 0; i < n; i += 1) {
    const v = line[p]
    out[i] = v
    const avg = (v + prev) * 0.5
    prev = v
    const y = all * avg + x1 - all * y1
    x1 = avg
    y1 = y
    line[p] = y * loss
    p = p + 1 === size ? 0 : p + 1
  }
  return out
}

// 多把樂器合奏的鋸齒波：每把音準與抖音略有不同，低通濾波隨時間開合
function ensemble(f, secs, { voices, spread, vib = 0.004, cut, attack, drive = 0, width = 0 }, rnd) {
  const n = Math.floor(secs * RATE)
  const out = new Float32Array(n)
  for (let v = 0; v < voices; v += 1) {
    const base = f * 2 ** (((voices > 1 ? v / (voices - 1) - 0.5 : 0) * spread) / 1200)
    const speed = 4.8 + rnd() * 1.2
    const ph0 = rnd() * TAU
    let ph = rnd()
    for (let i = 0; i < n; i += 1) {
      const t = i / RATE
      const dt = (base * (1 + vib * Math.min(1, t * 2.5) * Math.sin(TAU * speed * t + ph0))) / RATE
      ph += dt
      if (ph >= 1) ph -= 1
      const blep = (p) => (p < dt ? (p / dt) * (2 - p / dt) - 1 : p > 1 - dt ? ((p - 1) / dt) * ((p - 1) / dt + 2) + 1 : 0)
      let y = 2 * ph - 1 - blep(ph)
      // width > 0 時變成方波
      if (width) { const q = (ph + width) % 1; y -= 2 * q - 1 - blep(q) }
      out[i] += y / voices
    }
  }
  let a = 0
  let b = 0
  for (let i = 0; i < n; i += 1) {
    const t = i / RATE
    const k = 1 - Math.exp((-TAU * Math.min(RATE * 0.4, cut(t, f))) / RATE)
    const x = drive ? Math.tanh(out[i] * drive) : out[i]
    a += (x - a) * k
    b += (a - b) * k
    out[i] = b * Math.min(1, t / attack)
  }
  return out
}

const string = (cutoff, attack) => (f, rnd) => [0, 1].map(() => ensemble(f, 2.8, { voices: 4, spread: 22, cut: (t, h) => Math.min(cutoff, h * 7) * (0.75 + 0.25 * Math.min(1, t * 5)), attack }, rnd))

// hold：持續音，由播放端決定長度；其餘自然衰減
const INSTRUMENTS = {
  piano: { make: (f, rnd) => {
    const long = Math.min(2.6, 1.1 + 260 / f)
    const list = []
    for (let k = 1; k <= 14; k += 1) {
      const ratio = k * Math.sqrt(1 + 0.0004 * k * k)
      const amp = (k === 1 ? 1 : 0.85 / k ** 1.15) * Math.abs(Math.sin(Math.PI * k * 0.125) + 0.25)
      list.push([ratio * 1.0004, amp, long / (1 + k * 0.32)], [ratio * 0.9996, amp * 0.7, long / (0.8 + k * 0.3)])
    }
    return [partials(f, 2.4, list, rnd, 0.5)]
  } },
  bell: { make: (f, rnd) => [partials(f, 1.9, [[1, 1, 0.75], [2, 0.18, 0.4], [3.01, 0.26, 0.22], [5.42, 0.16, 0.1], [8.9, 0.07, 0.05]], rnd, 0.12)] },
  harpsi: { make: (f, rnd) => [pluck(f, 1.5, { bright: 0.95, sustain: 1.7, pick: 0.11 }, rnd)] },
  harp: { make: (f, rnd) => [pluck(f, 2, { bright: 0.42, sustain: 2.6, pick: 0.42 }, rnd)] },
  koto: { make: (f, rnd) => [pluck(f, 1.8, { bright: 0.75, sustain: 1.9, pick: 0.16 }, rnd)] },
  strings: { hold: true, make: string(4600, 0.035) },
  pad: { hold: true, make: string(1500, 0.12) },
  brass: { hold: true, make: (f, rnd) => [0, 1].map(() => ensemble(f, 2.2, { voices: 3, spread: 12, vib: 0.003, cut: (t, h) => h * (1.5 + 6 * Math.min(1, t / 0.05) * (0.6 + 0.4 * Math.exp(-t * 4))), attack: 0.018 }, rnd)) },
  flute: { hold: true, make: (f, rnd) => {
    const n = Math.floor(2.2 * RATE)
    const out = new Float32Array(n)
    let ph = 0
    let air = 0
    for (let i = 0; i < n; i += 1) {
      const t = i / RATE
      const v = Math.min(1, t * 3) * Math.sin(TAU * 5.1 * t)
      ph += (TAU * f * (1 + 0.005 * v)) / RATE
      air += ((rnd() * 2 - 1) - air) * 0.3
      out[i] = (Math.sin(ph) + 0.32 * Math.sin(2 * ph) + 0.12 * Math.sin(3 * ph) + air * (0.09 + 0.4 * Math.exp(-t * 45))) * (1 + 0.1 * v) * Math.min(1, t / 0.03)
    }
    return [out]
  } },
  guitar: { hold: true, make: (f, rnd) => {
    const a = pluck(f, 2.4, { bright: 0.8, sustain: 7, pick: 0.2 }, rnd)
    const b = pluck(f * 1.003, 2.4, { bright: 0.8, sustain: 7, pick: 0.3 }, rnd)
    finish([a, b], 1)
    let l = 0
    let m = 0
    for (let i = 0; i < a.length; i += 1) { l += (Math.tanh((a[i] + b[i]) * 5) - l) * 0.45; m += (l - m) * 0.45; a[i] = m }
    return [a]
  } },
  chip: { hold: true, make: (f, rnd) => [ensemble(f, 2, { voices: 1, spread: 0, vib: 0.003, cut: () => 9000, attack: 0.002, width: 0.25 }, rnd)] },
  synth: { hold: true, make: (f, rnd) => [0, 1].map(() => ensemble(f, 2.2, { voices: 5, spread: 34, vib: 0, cut: (t, h) => Math.min(9000, h * 4 + 5200 * Math.exp(-t * 5)), attack: 0.004 }, rnd)) },
  bass: { hold: true, make: (f, rnd) => {
    const a = pluck(f, 1.4, { bright: 0.5, sustain: 2.4, pick: 0.25 }, rnd)
    const b = partials(f, 1.4, [[1, 1, 0.9], [2, 0.35, 0.5], [3, 0.12, 0.3]], () => 0)
    finish([a], 0.55)
    finish([b], 1)
    for (let i = 0; i < a.length; i += 1) a[i] = Math.tanh((a[i] + b[i]) * 1.2)
    return [a]
  } }
}
export const INSTRUMENT_NAMES = Object.keys(INSTRUMENTS)
export const holds = (name) => !!INSTRUMENTS[name].hold

// 每三個半音算一個音，中間的音用變速播放補上
export const rootOf = (midi) => Math.round(midi / 3) * 3
export function renderTone(name, root) {
  return finish(INSTRUMENTS[name].make(hz(root), createRandom(root * 97 + name.length * 13 + 5)), 0.9)
}

// ---- 鼓組 ----
function shape(secs, fn, peak = 0.95) {
  const n = Math.floor(secs * RATE)
  const out = new Float32Array(n)
  for (let i = 0; i < n; i += 1) out[i] = fn(i / RATE, i)
  return finish([out], peak)[0]
}
// 音高下滑的鼓皮；回傳某時間的相位
const sweep = (from, to, speed) => (t) => TAU * (to * t + ((from - to) * (1 - Math.exp(-t * speed))) / speed)

export function renderDrums() {
  const rnd = createRandom(4242)
  const white = () => rnd() * 2 - 1
  const band = (lo, hi) => {
    let a = 0
    let b = 0
    const kl = 1 - Math.exp((-TAU * lo) / RATE)
    const kh = 1 - Math.exp((-TAU * hi) / RATE)
    return () => { a += (white() - a) * kh; b += (a - b) * kl; return a - b }
  }
  const E = Math.exp
  const metal = (t) => { let s = 0; for (const f of [2050, 3080, 3690, 5230, 5410, 8010]) s += Math.sign(Math.sin(TAU * f * t)); return s / 6 }
  const hatN = band(6500, 14000)
  const openN = band(5500, 14000)
  const crashN = band(2800, 13000)
  const snareN = band(1300, 9000)
  const clapN = band(900, 4200)
  const kickP = sweep(210, 47, 34)
  const click = band(1800, 8000)
  // 太鼓「咚」：鼓皮的不規則泛音加上棒子打在皮上的短促聲
  const skin = (f, long) => {
    const slap = band(250, 2600)
    const modes = [[1, 1, 0.26], [1.59, 0.5, 0.15], [2.14, 0.3, 0.1], [2.65, 0.2, 0.07], [3.5, 0.12, 0.04]].map(([r, a, d]) => ({ ph: sweep(f * r * 1.5, f * r, 45), a, d: d * long }))
    return (t) => modes.reduce((s, m) => s + Math.sin(m.ph(t)) * m.a * E(-t / m.d), 0) * Math.min(1, t / 0.001) + slap() * 1.6 * E(-t * 95)
  }
  const wood = (list) => { const tick = band(1800, 9000); return (t) => list.reduce((s, [f, a, d]) => s + Math.sin(TAU * f * t) * a * E(-t / d), 0) + tick() * 1.3 * E(-t * 220) }
  return {
    kick: shape(0.34, (t) => Math.tanh(Math.sin(kickP(t)) * 1.7 * E(-t * 9)) + click() * 0.5 * E(-t * 260)),
    snare: shape(0.26, (t) => Math.sin(sweep(260, 185, 40)(t)) * 0.65 * E(-t * 24) + snareN() * 1.4 * E(-t * 19)),
    rim: shape(0.09, wood([[1720, 0.8, 0.012], [820, 0.6, 0.016]])),
    clap: shape(0.24, (t) => clapN() * (t < 0.03 ? E(-(t % 0.011) * 260) : E(-(t - 0.03) * 24))),
    hat: shape(0.06, (t) => (hatN() + metal(t) * 0.16) * E(-t * 75)),
    open: shape(0.32, (t) => (openN() + metal(t) * 0.16) * E(-t * 12)),
    shaker: shape(0.09, (t) => hatN() * Math.min(1, t / 0.022) * E(-t * 42)),
    crash: shape(1.9, (t) => (crashN() + metal(t) * 0.1) * E(-t * 2.6)),
    jingle: shape(0.22, (t) => [5120, 6330, 7480, 8890].reduce((s, f) => s + Math.sin(TAU * f * t), 0) * 0.25 * E(-t * 20) + hatN() * 0.3 * E(-t * 40)),
    tom: shape(0.42, skin(98, 1.3)),
    don: shape(0.34, skin(128, 0.9)),
    boom: shape(0.75, skin(74, 2)),
    ka: shape(0.12, wood([[1080, 0.9, 0.02], [1790, 0.6, 0.013], [2660, 0.4, 0.008]])),
    shine: shape(0.3, (t) => [3136, 4699, 6272].reduce((s, f, k) => s + Math.sin(TAU * f * t) * E(-t * (12 + k * 7)), 0) * Math.min(1, t / 0.002))
  }
}
// 音樂廳殘響
export function renderRoom(rate = RATE, secs = 1.5) {
  const rnd = createRandom(77)
  // 殘響的取樣率必須和裝置相同，濾波係數跟著換算，聽起來才一致
  const k = (t) => 1 - (1 - (0.62 * Math.exp(-t * 2.2) + 0.08)) ** (RATE / rate)
  return [0, 1].map(() => {
    let lp = 0
    const out = new Float32Array(Math.floor(secs * rate))
    for (let i = 0; i < out.length; i += 1) {
      const t = i / rate
      lp += ((rnd() * 2 - 1) - lp) * k(t)
      out[i] = t < 0.012 ? 0 : lp * Math.exp(-t * 4.4)
    }
    return out
  })
}
