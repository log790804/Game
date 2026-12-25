// 點唱機的聲音：主旋律、伴奏與接唱時的倒數節拍。全部由規則的事件推動，暫停時會跟著停。
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12)

// 主旋律：兩個稍微走音的波形疊起來，聽起來比較像合唱
export function sing({ tone }, midi, len, v = 0.2, at = 0) {
  const f = hz(midi)
  const t = Math.max(0.16, len * 1.05)
  tone({ f, t, type: 'triangle', v, at })
  tone({ f: f * 1.004, t: t * 0.8, type: 'square', v: v * 0.16, at })
  tone({ f: f * 2, t: t * 0.45, type: 'sine', v: v * 0.3, at })
}

export function playBeat({ tone, hiss }, { n, root }) {
  const s = n % 8
  if (s % 4 === 0) tone({ f: 120, to: 42, t: 0.13, v: 0.32 })
  if (s % 4 === 2) hiss({ t: 0.09, v: 0.1, f: 1900 })
  if (s % 2 === 1) hiss({ t: 0.03, v: 0.04, f: 7000 })
  if (s % 2 === 0) tone({ f: hz(root - 24 + (s === 6 ? 7 : 0)), t: 0.26, type: 'triangle', v: 0.13 })
}

const WALK = [0, 7, 12, 7, 3, 7, 10, 7]
export function playPulse({ tone, hiss }, { n, hurry }) {
  tone({ f: hz(38 + WALK[n % 8]), t: 0.2, type: 'triangle', v: 0.14 })
  if (n % 2) hiss({ t: 0.05, v: 0.07, f: 2600 })
  else tone({ f: 110, to: 45, t: 0.1, v: 0.24 })
  if (hurry) for (const at of [0, 0.25]) tone({ f: 1180, t: 0.03, type: 'square', v: 0.05, at })
}

// 接對一個字：把這個字原本的音唱出來
export function singUnit(audio, notes) { notes.forEach((m, i) => sing(audio, m, 0.22, 0.2, i * 0.1)) }
