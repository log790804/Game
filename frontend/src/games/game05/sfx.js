// 貪食蛇的專屬音效，用共用底層的合成器即時產生。
export function createSfx({ tone, hiss }) {
  const run = (notes, gap, o) => notes.forEach((f, i) => tone({ f, at: i * gap, ...o }))
  return {
    // 連續吃到時音高會一路往上
    eat: (n) => { const f = 520 * 2 ** (Math.min(n, 12) / 12); tone({ f, to: f * 1.5, t: 0.09, type: 'triangle', v: 0.22 }); hiss({ t: 0.04, v: 0.12, f: 2400 }) },
    gold: () => run([784, 988, 1318, 1568], 0.05, { t: 0.18, type: 'triangle', v: 0.2 }),
    drop: () => run([1046, 1318, 1046, 1318], 0.12, { t: 0.1, type: 'sine', v: 0.09 }),
    net: (big) => { hiss({ t: 0.28, v: 0.45, f: 700, to: 5200, q: 1.4 }); run([523, 659, 784, 1046, 1318], 0.035, { t: 0.2, type: 'triangle', v: 0.17 }); if (big) { tone({ f: 260, to: 40, t: 0.4, v: 0.8 }); hiss({ t: 0.3, v: 0.6, f: 2600, to: 200, at: 0.05 }) } },
    goldIn: () => run([1568, 2093], 0.09, { t: 0.25, type: 'sine', v: 0.1 }),
    turn: () => tone({ f: 340, to: 400, t: 0.03, type: 'triangle', v: 0.05 }),
    dash: () => { hiss({ t: 0.2, v: 0.3, f: 500, to: 3400, q: 1.2 }); tone({ f: 200, to: 560, t: 0.14, type: 'sawtooth', v: 0.07 }) },
    bite: (k) => { hiss({ t: 0.07, v: 0.7, f: 3200, to: 500 }); tone({ f: 240, to: 50, t: 0.16 + k * 0.16, v: 0.8 }); tone({ f: 1300, to: 260, t: 0.1, type: 'square', v: 0.12, at: 0.03 }) },
    crash: () => { hiss({ t: 0.1, v: 0.4, f: 900, to: 200 }); tone({ f: 170, to: 60, t: 0.18, v: 0.6 }); run([700, 560, 700, 560], 0.09, { t: 0.08, type: 'sine', v: 0.07 }) },
    guard: () => run([880, 1320], 0.03, { t: 0.12, type: 'square', v: 0.05 }),
    parry: () => { run([1318, 1760, 2637], 0.045, { t: 0.4, type: 'triangle', v: 0.24 }); hiss({ t: 0.12, v: 0.3, f: 6000, to: 2500 }) },
    clash: () => { hiss({ t: 0.2, v: 0.5, f: 4200, to: 900 }); tone({ f: 980, to: 240, t: 0.25, type: 'sawtooth', v: 0.14 }) },
    empty: () => tone({ f: 150, to: 110, t: 0.09, type: 'square', v: 0.07 }),
    kick: () => { tone({ f: 420, to: 130, t: 0.12, type: 'triangle', v: 0.4 }); hiss({ t: 0.05, v: 0.3, f: 1200 }) },
    boom: () => { hiss({ t: 0.6, v: 0.8, f: 900, to: 60, type: 'lowpass' }); tone({ f: 130, to: 28, t: 0.6, v: 0.8 }) },
    zap: () => { hiss({ t: 0.35, v: 0.7, f: 6000, to: 400 }); tone({ f: 1800, to: 70, t: 0.3, type: 'sawtooth', v: 0.18 }) },
    storm: () => hiss({ t: 0.7, v: 0.3, f: 160, to: 90, type: 'lowpass' }),
    item: () => run([660, 880, 1108], 0.06, { t: 0.12, type: 'square', v: 0.07 }),
    pop: () => { tone({ f: 500, to: 1400, t: 0.07, v: 0.3 }); hiss({ t: 0.06, v: 0.25, f: 4000 }) },
    warp: () => tone({ f: 300, to: 1200, t: 0.2, type: 'sine', v: 0.14 }),
    full: () => run([784, 988, 1318], 0.07, { t: 0.16, type: 'triangle', v: 0.16 }),
    rage: () => { tone({ f: 80, to: 700, t: 0.6, type: 'sawtooth', v: 0.2 }); hiss({ t: 0.8, v: 0.45, f: 250, to: 5000 }); run([880, 1318, 1760], 0.07, { t: 0.4, type: 'square', v: 0.07 }) },
    ko: () => { hiss({ t: 0.8, v: 0.6, f: 2400, to: 80, type: 'lowpass' }); tone({ f: 190, to: 30, t: 0.8, v: 0.8 }); run([700, 520, 350, 200], 0.1, { t: 0.14, type: 'triangle', v: 0.16 }) },
    respawn: () => run([392, 523, 659, 784], 0.05, { t: 0.14, type: 'triangle', v: 0.14 }),
    shrink: () => { hiss({ t: 0.35, v: 0.35, f: 400, to: 1500 }); tone({ f: 110, to: 80, t: 0.3, type: 'sawtooth', v: 0.14 }) },
    warn: () => run([440, 440], 0.16, { t: 0.1, type: 'square', v: 0.07 }),
    tick: () => tone({ f: 660, t: 0.12, type: 'square', v: 0.12 }),
    go: () => [523, 784, 1046].forEach((f) => tone({ f, t: 0.45, type: 'square', v: 0.09 })),
    win: () => run([523, 659, 784, 1046, 784, 1046], 0.12, { t: 0.24, type: 'square', v: 0.1 })
  }
}
