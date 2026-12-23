// 庭院配樂：日本陰旋音階的撥弦與太鼓，越接近成五越緊湊。由規則的節拍事件推動，暫停時會跟著停。
const SCALE = [146.83, 155.56, 196, 220, 233.08, 293.66, 311.13, 392, 440, 466.16, 587.33]
const TUNE = [5, , , 8, , 7, , , 6, , 5, , 3, , , , 4, , 5, , 7, , 8, , 9, , 8, , 7, , , , 10, , , 9, , 8, , 7, 8, , , , 6, , 5, , 3, , 5, , 4, , 3, , 1, , 0, , , , , ,]
const BASS = [0, 0, 2, 1]

export function playBeat({ tone, hiss }, { n, heat }) {
  const s = n % 64
  const step = s % 16
  const note = TUNE[s]
  if (note !== undefined) {
    const f = SCALE[note]
    tone({ f: f * 1.01, to: f, t: 0.55, type: 'triangle', v: 0.075 })
    tone({ f: f * 2, t: 0.14, type: 'square', v: 0.012 })
  }
  if (step === 0) tone({ f: SCALE[BASS[(s / 16) | 0]] / 2, t: 1.4, type: 'triangle', v: 0.09 })
  if (step === 8) tone({ f: SCALE[BASS[(s / 16) | 0]] * 0.75, t: 0.7, type: 'triangle', v: 0.05 })
  if (step % 8 === 4) hiss({ t: 0.03, v: 0.03, f: 5200 })
  if (heat && step % 4 === 0) { tone({ f: 105, to: 48, t: 0.2, v: 0.2 }); hiss({ t: 0.04, v: 0.04, f: 420 }) }
  if (heat > 1 && [3, 6, 11, 14].includes(step)) tone({ f: 130, to: 62, t: 0.12, v: 0.13 })
  if (heat > 1 && step % 2 === 0) tone({ f: SCALE[(step / 2) % 3 + 5], t: 0.12, type: 'triangle', v: 0.05 })
}
