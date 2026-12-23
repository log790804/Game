// 砲戰專用音效，全部即時合成
export const SOUND = {
  fire: (a, k, kind) => {
    const big = kind === 'mega'
    a.hiss({ t: big ? 0.5 : 0.22, v: 0.55, f: big ? 700 : 1500 - k * 500, to: 90, type: 'lowpass' })
    a.tone({ f: big ? 150 : 230 - k * 60, to: 38, t: big ? 0.5 : 0.24, v: 0.75 })
    a.tone({ f: 900, to: 260, t: 0.07, type: 'square', v: 0.08 })
  },
  whistle: (a, k) => a.tone({ f: 1500 + k * 500, to: 520, t: 0.7, type: 'sine', v: 0.035, at: 0.1 }),
  boom: (a, kind) => {
    const size = kind === 'mega' ? 1 : kind === 'triple' ? 0.35 : 0.6
    a.hiss({ t: 0.35 + size * 0.5, v: 0.45 + size * 0.4, f: 1700 - size * 700, to: 50, type: 'lowpass' })
    a.tone({ f: 170 - size * 50, to: 26, t: 0.3 + size * 0.4, v: 0.55 + size * 0.35 })
    a.hiss({ t: 0.3, v: 0.12, f: 3400, to: 900, at: 0.12 })
  },
  ice: (a) => [2093, 2637, 3136, 3951].forEach((f, i) => a.tone({ f, to: f * 0.92, t: 0.35, type: 'triangle', v: 0.1, at: i * 0.035 })),
  hurt: (a, k) => { a.tone({ f: 620, to: 180, t: 0.16, type: 'square', v: 0.07 + k * 0.05 }); a.hiss({ t: 0.09, v: 0.4 * k + 0.15, f: 2400, to: 500 }) },
  charge: (a) => a.tone({ f: 190, to: 300, t: 0.1, type: 'triangle', v: 0.14 }),
  peak: (a) => a.tone({ f: 1046, t: 0.09, type: 'square', v: 0.07 }),
  parry: (a, n) => { [1318, 1760, 2637].forEach((f, i) => a.tone({ f: f * 1.06 ** Math.min(8, n - 1), t: 0.35, type: 'triangle', v: 0.2, at: i * 0.04 })); a.hiss({ t: 0.12, v: 0.35, f: 4200, to: 1600 }) },
  shield: (a) => a.tone({ f: 520, to: 880, t: 0.14, type: 'triangle', v: 0.13 }),
  splash: (a) => { a.hiss({ t: 0.45, v: 0.5, f: 1400, to: 300, q: 0.6 }); a.tone({ f: 420, to: 90, t: 0.25, v: 0.3 }) },
  drill: (a) => a.hiss({ t: 0.4, v: 0.3, f: 420, to: 260, q: 4 }),
  meteor: (a) => a.hiss({ t: 0.5, v: 0.18, f: 3000, to: 500, q: 2 }),
  tide: (a) => [220, 277, 220, 277].forEach((f, i) => a.tone({ f, t: 0.28, type: 'sawtooth', v: 0.1, at: i * 0.3 }))
}
