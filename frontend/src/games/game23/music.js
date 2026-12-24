// 深夜宅邸的配樂：低音撥弦的爵士走步、鐘擺聲，最後一回合與搶答時加快加緊。由規則的節拍事件推動，暫停時會跟著停。
const n = (k) => 110 * 2 ** (k / 12)
const WALK = [0, 3, 7, 9, 10, 9, 7, 3, 5, 8, 12, 14, 7, 6, 5, 2]
const TUNE = { 0: 24, 3: 27, 6: 26, 10: 22, 16: 24, 19: 31, 22: 30, 26: 27, 32: 29, 35: 32, 38: 31, 42: 27, 48: 26, 51: 23, 54: 26, 58: 19 }

export function playBeat({ tone, hiss }, { n: beat, heat }) {
  const s = beat % 64
  if (s % 4 === 0) tone({ f: n(WALK[(s / 4) | 0]), t: 0.32, type: 'triangle', v: 0.17 })
  if (s % 4 === 2) hiss({ t: 0.03, v: 0.05, f: 6400 })
  if (s % 8 === 0) tone({ f: 1700, t: 0.02, type: 'square', v: 0.018 })
  if (s % 8 === 4) tone({ f: 1250, t: 0.02, type: 'square', v: 0.018 })
  if (TUNE[s] !== undefined) { tone({ f: n(TUNE[s]), t: 0.5, type: 'triangle', v: 0.055 }); tone({ f: n(TUNE[s]) * 1.005, t: 0.3, type: 'square', v: 0.012 }) }
  if (heat && s % 4 === 0) tone({ f: 95, to: 45, t: 0.16, v: 0.24 })
  if (heat && s % 2 === 1) hiss({ t: 0.02, v: 0.035, f: 8000 })
  if (heat > 1 && s % 2 === 0) tone({ f: n(24 + (s % 8 === 0 ? 0 : s % 8 === 4 ? 3 : 7)), t: 0.09, type: 'square', v: 0.022 })
}
