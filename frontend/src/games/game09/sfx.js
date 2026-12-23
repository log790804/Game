// 打地鼠專屬音效：用共用底層的 tone / hiss 即時合成，不需要音檔。
// at 會讓聲音依左右玩家分開音高，兩人不必看畫面也分得出是誰打中。
const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51]

export function createSfx({ tone, hiss }) {
  const side = (id) => (id ? 1.122 : 1)
  const chord = (list, o = {}, gap = 0.06) => list.forEach((f, i) => tone({ f, t: 0.18, type: 'square', v: 0.09, at: i * gap, ...o }))
  return {
    // 敲中：木槌的「扣」加上低頻，連擊越高音越高
    bonk(id, combo, big) {
      hiss({ t: 0.045, v: 0.5, f: 2400, to: 500 })
      tone({ f: 330 * side(id), to: 90, t: 0.11, v: big ? 0.75 : 0.55 })
      tone({ f: 820 * side(id), to: 520, t: 0.045, type: 'square', v: 0.1 })
      tone({ f: SCALE[Math.min(7, Math.floor(combo / 3))] * side(id), t: 0.13, type: 'triangle', v: 0.16, at: 0.03 })
    },
    perfect: (id) => tone({ f: 1568 * side(id), to: 2093, t: 0.14, type: 'triangle', v: 0.14, at: 0.04 }),
    gold: () => chord([1318, 1760, 2093, 2637], { type: 'triangle', v: 0.16, t: 0.22 }, 0.045),
    early: (id) => [1046, 1568, 2093].forEach((f, i) => tone({ f: f * side(id), t: 0.12, type: 'square', v: 0.07, at: i * 0.035 })),
    twin: () => chord([784, 1175, 1568, 2349], { type: 'triangle', v: 0.17, t: 0.2 }, 0.05),
    thief() { [180, 220, 180, 240].forEach((f, i) => tone({ f, to: f * 0.7, t: 0.07, type: 'square', v: 0.09, at: i * 0.09 })); hiss({ t: 0.4, v: 0.18, f: 300, to: 900, type: 'lowpass' }) },
    steal: () => { chord([1568, 1318, 1046, 784, 523], { type: 'square', v: 0.08, t: 0.09 }, 0.06); hiss({ t: 0.3, v: 0.15, f: 3000, to: 6000 }) },
    clang() { [1240, 1870, 2790].forEach((f) => tone({ f, to: f * 0.96, t: 0.24, type: 'triangle', v: 0.13 })); hiss({ t: 0.05, v: 0.4, f: 4200 }) },
    whiff() { hiss({ t: 0.1, v: 0.16, f: 700, to: 300 }); tone({ f: 150, to: 80, t: 0.08, v: 0.22 }) },
    chick() { tone({ f: 1500, to: 2300, t: 0.07, type: 'square', v: 0.1 }); tone({ f: 2100, to: 900, t: 0.22, type: 'square', v: 0.1, at: 0.08 }); tone({ f: 220, to: 120, t: 0.3, type: 'sawtooth', v: 0.12, at: 0.1 }) },
    pop: () => tone({ f: 260, to: 520, t: 0.05, type: 'sine', v: 0.06 }),
    tier: (t) => chord([523, 659, 784, 1046, 1318].slice(0, 2 + t), {}, 0.05),
    comboBreak: () => tone({ f: 420, to: 140, t: 0.28, type: 'sawtooth', v: 0.08 }),
    bomb: () => chord([740, 740], { v: 0.1, t: 0.08 }, 0.12),
    bombHit(rally) { hiss({ t: 0.12, v: 0.5, f: 1200, to: 3800 }); tone({ f: 240 + rally * 45, to: 620 + rally * 90, t: 0.2, type: 'sawtooth', v: 0.15 }); tone({ f: 150, to: 60, t: 0.12, v: 0.6 }) },
    fuse: (k) => tone({ f: 900 + k * 700, t: 0.035, type: 'square', v: 0.06 }),
    boom() { hiss({ t: 0.75, v: 0.95, f: 1100, to: 50, type: 'lowpass' }); tone({ f: 140, to: 26, t: 0.7, v: 0.95 }); hiss({ t: 0.16, v: 0.5, f: 4200, to: 900 }) },
    gaugeFull: () => chord([784, 988, 1318], { type: 'triangle', v: 0.15 }),
    prank: () => { tone({ f: 340, to: 1100, t: 0.4, type: 'triangle', v: 0.2 }); hiss({ t: 0.4, v: 0.2, f: 500, to: 3000 }) },
    reflect: () => chord([1318, 1760, 2637], { type: 'triangle', v: 0.22, t: 0.32 }, 0.04),
    splat() { hiss({ t: 0.28, v: 0.7, f: 900, to: 160, type: 'lowpass' }); tone({ f: 210, to: 70, t: 0.18, v: 0.4 }) },
    wipe: () => hiss({ t: 0.12, v: 0.35, f: 1400, to: 400 }),
    rush: () => chord([600, 760, 960, 1200], { type: 'sawtooth', v: 0.06, t: 0.09 }, 0.05),
    kingIntro() { [98, 98, 131, 98].forEach((f, i) => tone({ f, to: f * 0.96, t: 0.26, type: 'sawtooth', v: 0.24, at: i * 0.2 })); tone({ f: 60, to: 34, t: 1.1, v: 0.7 }) },
    kingHit(hp) { hiss({ t: 0.09, v: 0.6, f: 2000, to: 260 }); tone({ f: 230, to: 48, t: 0.24, v: 0.85 }); tone({ f: 500 + (12 - hp) * 60, t: 0.12, type: 'square', v: 0.1, at: 0.03 }) },
    kingEnd: () => chord([523, 659, 784, 1046, 784, 1046, 1318], { v: 0.11, t: 0.2 }, 0.085),
    count: () => tone({ f: 660, t: 0.12, type: 'square', v: 0.12 }),
    go: () => [523, 784, 1046].forEach((f) => tone({ f, t: 0.42, type: 'square', v: 0.09 })),
    hurry: () => tone({ f: 990, t: 0.07, type: 'square', v: 0.09 }),
    win: () => chord([523, 659, 784, 1046, 784, 1046], { t: 0.24, v: 0.1 }, 0.12)
  }
}
