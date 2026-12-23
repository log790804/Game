// 翻牌專用的合成音效。
const SCALE = [523, 587, 659, 784, 880, 1046, 1175, 1318]
export function createSounds({ tone, hiss, sfx }) {
  const chime = (list, gap, t, v, type = 'triangle') => list.forEach((f, i) => tone({ f, t, type, v, at: i * gap }))
  return {
    move: () => tone({ f: 900, to: 1100, t: 0.025, type: 'square', v: 0.025 }),
    flip: (second) => { hiss({ t: 0.07, v: 0.22, f: 1600, to: 4200, q: 1.2 }); tone({ f: second ? 520 : 390, to: second ? 660 : 500, t: 0.07, type: 'triangle', v: 0.14 }) },
    cover: () => hiss({ t: 0.05, v: 0.07, f: 2600, to: 1200 }),
    deal: () => { for (let i = 0; i < 9; i += 1) hiss({ t: 0.05, v: 0.13, f: 2200 + i * 120, to: 900, at: i * 0.045 }) },
    miss: () => { tone({ f: 260, to: 180, t: 0.13, type: 'square', v: 0.09 }); tone({ f: 200, to: 120, t: 0.2, type: 'square', v: 0.09, at: 0.12 }) },
    deny: () => tone({ f: 170, to: 140, t: 0.08, type: 'square', v: 0.08 }),
    // 連續配對時音階一路往上
    match: (combo, steal) => {
      const b = Math.min(combo - 1, 4)
      chime([SCALE[b], SCALE[b + 2], SCALE[Math.min(7, b + 4)]], 0.06, 0.28, 0.17)
      hiss({ t: 0.3, v: 0.16, f: 1200, to: 6000, q: 0.7 })
      if (steal) { hiss({ t: 0.12, v: 0.35, f: 4200, to: 1400 }); tone({ f: 1400, to: 500, t: 0.18, type: 'sawtooth', v: 0.1 }) }
    },
    cast: () => { tone({ f: 240, to: 760, t: 0.3, type: 'sawtooth', v: 0.07, at: 0.28 }); hiss({ t: 0.5, v: 0.16, f: 500, to: 2200, at: 0.28 }) },
    heal: () => chime([659, 880, 1108, 1318], 0.07, 0.3, 0.1, 'sine'),
    ward: () => chime([392, 587, 784], 0.05, 0.35, 0.13),
    reveal: () => chime([1318, 1568, 1976, 2349], 0.05, 0.25, 0.06, 'sine'),
    chaos: () => { tone({ f: 300, to: 900, t: 0.25, type: 'sawtooth', v: 0.08 }); tone({ f: 900, to: 260, t: 0.3, type: 'sawtooth', v: 0.08, at: 0.24 }) },
    freeze: () => { chime([2093, 1760, 2637], 0.03, 0.2, 0.1); hiss({ t: 0.35, v: 0.25, f: 7000, to: 2500 }) },
    thaw: () => { hiss({ t: 0.2, v: 0.35, f: 5200, to: 1500 }); chime([1976, 1318], 0.04, 0.1, 0.08) },
    struggle: () => hiss({ t: 0.04, v: 0.2, f: 4200 }),
    parry: (n) => { sfx.parry(); tone({ f: 500 + n * 130, to: 1300 + n * 200, t: 0.2, type: 'square', v: 0.08 }) },
    bounty: () => { chime([1046, 1318, 1046, 1568], 0.08, 0.16, 0.11, 'square') },
    bountyWin: () => { chime([784, 1046, 1318, 1568, 2093], 0.055, 0.4, 0.15); hiss({ t: 0.5, v: 0.2, f: 900, to: 7000, at: 0.1 }) },
    clash: () => { sfx.boom(); tone({ f: 1700, to: 300, t: 0.28, type: 'sawtooth', v: 0.13 }); hiss({ t: 0.35, v: 0.35, f: 5000, to: 700 }) },
    last: () => { tone({ f: 110, to: 440, t: 0.6, type: 'sawtooth', v: 0.12 }); chime([440, 587, 880], 0.1, 0.35, 0.12, 'square') },
    shiftWarn: () => chime([330, 330, 330], 0.14, 0.08, 0.09, 'square'),
    shift: () => hiss({ t: 0.4, v: 0.3, f: 500, to: 2400, q: 0.8 }),
    turn: (id) => chime(id ? [587, 440] : [440, 587], 0.07, 0.12, 0.09, 'square')
  }
}
