// 水下音效：以共用合成器自組。吃得越連續音越高，魚越大聲音越低沉。
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24]

export function createSounds({ tone, hiss }) {
  const blub = (f, at = 0, v = 0.2) => tone({ f, to: f * 2.1, t: 0.07, v, at })
  return {
    eat(rank, chain, gold) {
      const f = 330 * 2 ** (SCALE[Math.min(SCALE.length - 1, chain - 1)] / 12)
      hiss({ t: 0.05, v: 0.2 + rank * 0.05, f: 1500 - rank * 200, to: 350 })
      tone({ f: f * (1.1 - rank * 0.05), to: f * 1.5, t: 0.09, type: 'triangle', v: 0.24 })
      if (rank >= 3) tone({ f: 190 - rank * 18, to: 60, t: 0.14, v: 0.45 })
      if (gold) [1046, 1318, 1568, 2093].forEach((n, i) => tone({ f: n, t: 0.2, type: 'triangle', v: 0.16, at: i * 0.05 }))
    },
    orb: () => blub(700, 0, 0.1),
    dash: () => { hiss({ t: 0.2, v: 0.3, f: 500, to: 2400, q: 1.1 }); tone({ f: 170, to: 75, t: 0.14, v: 0.32 }); blub(420, 0.06, 0.12) },
    tired: () => tone({ f: 170, to: 110, t: 0.12, type: 'square', v: 0.07 }),
    suck: () => { hiss({ t: 0.75, v: 0.24, f: 280, to: 1500, q: 2.4 }); tone({ f: 85, to: 230, t: 0.7, type: 'triangle', v: 0.16 }) },
    loaded: () => { tone({ f: 660, t: 0.1, type: 'square', v: 0.06 }); tone({ f: 990, t: 0.12, type: 'square', v: 0.06, at: 0.06 }) },
    spit: (k) => { tone({ f: 170 + k * 60, to: 720, t: 0.13, v: 0.38 }); hiss({ t: 0.1, v: 0.2, f: 1800, to: 500 }) },
    trap: () => { [240, 330, 450].forEach((f, i) => blub(f, i * 0.05, 0.3)); hiss({ t: 0.14, v: 0.2, f: 900 }) },
    pop: () => { hiss({ t: 0.04, v: 0.3, f: 3400 }); blub(900, 0, 0.2) },
    bite: (crit) => {
      hiss({ t: 0.06, v: 0.5, f: 3000, to: 700 })
      hiss({ t: 0.07, v: 0.4, f: 1900, to: 400, at: 0.05 })
      tone({ f: crit ? 200 : 260, to: 50, t: crit ? 0.28 : 0.18, v: 0.7 })
      if (crit) tone({ f: 1300, to: 320, t: 0.16, type: 'square', v: 0.08 })
    },
    clash: () => { tone({ f: 150, to: 38, t: 0.35, v: 0.8 }); hiss({ t: 0.22, v: 0.5, f: 2600, to: 400 }); tone({ f: 880, to: 260, t: 0.24, type: 'sawtooth', v: 0.1 }) },
    grab: () => { hiss({ t: 0.08, v: 0.5, f: 1400, to: 250 }); tone({ f: 330, to: 90, t: 0.22, type: 'sawtooth', v: 0.18 }) },
    dodge: () => { hiss({ t: 0.28, v: 0.4, f: 700, to: 4200, q: 1.4 }); [988, 1480].forEach((f, i) => tone({ f, t: 0.16, type: 'triangle', v: 0.16, at: 0.03 + i * 0.05 })) },
    gorge: () => { [392, 523, 659, 784, 1046].forEach((f, i) => tone({ f, t: 0.14, type: 'square', v: 0.09, at: i * 0.04 })); hiss({ t: 0.35, v: 0.3, f: 600, to: 3600 }) },
    pearl: () => [784, 988, 1175, 1568].forEach((f, i) => tone({ f, t: 0.24, type: 'triangle', v: 0.15, at: i * 0.07 })),
    pearlGet: () => { tone({ f: 880, to: 1320, t: 0.16, type: 'triangle', v: 0.22 }); blub(620, 0.03, 0.16) },
    pearlTick: () => tone({ f: 1318, t: 0.07, type: 'triangle', v: 0.08 }),
    pearlDrop: () => { tone({ f: 900, to: 300, t: 0.2, type: 'triangle', v: 0.2 }); blub(380, 0.04, 0.2) },
    struggle: () => blub(260 + Math.random() * 260, 0, 0.24),
    escape: () => { [392, 523, 784].forEach((f, i) => tone({ f, t: 0.13, type: 'square', v: 0.1, at: i * 0.05 })); hiss({ t: 0.24, v: 0.35, f: 500, to: 3000 }) },
    swallow: () => { tone({ f: 420, to: 45, t: 0.42, v: 0.85 }); hiss({ t: 0.4, v: 0.45, f: 1500, to: 90, type: 'lowpass' }); tone({ f: 85, to: 58, t: 0.4, type: 'sawtooth', v: 0.2, at: 0.36 }) },
    level: (n) => [523, 659, 784, 1046, 1318].slice(0, n).forEach((f, i) => tone({ f, t: 0.18, type: 'square', v: 0.09, at: i * 0.055 })),
    shrink: () => tone({ f: 460, to: 150, t: 0.26, type: 'triangle', v: 0.2 }),
    alert: () => { tone({ f: 1050, t: 0.06, type: 'square', v: 0.08 }); tone({ f: 1050, t: 0.08, type: 'square', v: 0.08, at: 0.09 }) },
    sting: () => { hiss({ t: 0.1, v: 0.2, f: 5200, to: 2600 }); tone({ f: 1500, to: 700, t: 0.09, type: 'square', v: 0.06 }) },
    warn: () => { for (let i = 0; i < 4; i += 1) tone({ f: i % 2 ? 98 : 104, t: 0.34, type: 'sawtooth', v: 0.24, at: i * 0.4 }) },
    shark: () => { hiss({ t: 1.6, v: 0.6, f: 160, to: 900, type: 'lowpass' }); tone({ f: 48, to: 70, t: 1.4, type: 'sawtooth', v: 0.26 }) },
    thunder: () => { hiss({ t: 0.7, v: 0.7, f: 5200, to: 150 }); for (let i = 0; i < 4; i += 1) tone({ f: 1800 - i * 300, to: 90, t: 0.16, type: 'sawtooth', v: 0.13, at: i * 0.06 }); tone({ f: 110, to: 28, t: 0.6, v: 0.8 }) }
  }
}
