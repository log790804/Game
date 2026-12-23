// 西部風的合成音效與配樂。配樂由規則發出的節拍事件觸發，暫停或慢動作時會自然停頓。
export function playBeat({ tone, hiss }, e, hot) {
  if (e.calm) {
    // 對峙：心跳、風聲與零星的口哨
    tone({ f: 74, to: 44, t: 0.13, v: 0.5 })
    tone({ f: 66, to: 40, t: 0.14, v: 0.36, at: 0.17 })
    if (e.n % 3 === 0) hiss({ t: 1.4, v: 0.05, f: 500, to: 900, q: 3 })
    if (e.n === 1) whistle(tone, [[880, 0], [1174, 0.13], [880, 0.26], [1174, 0.39], [880, 0.52]], 0.05)
    return
  }
  // 槍戰：馬蹄節奏加上撥弦
  const s = e.n % 16
  const root = [110, 110, 87.3, 98][Math.floor(e.n / 16) % 4]
  if (s % 4 === 0) tone({ f: 130, to: 45, t: 0.11, v: 0.34 })
  if (s % 4 === 2 || s % 4 === 3) hiss({ t: 0.04, v: 0.09, f: 1500, to: 700 })
  if (s % 8 === 4) hiss({ t: 0.09, v: 0.13, f: 2300 })
  if ([0, 3, 6, 8, 11, 14].includes(s)) twang(tone, root * [1, 1.5, 2, 1, 1.5, 1.78][[0, 3, 6, 8, 11, 14].indexOf(s)], 0.075)
  if (hot && s % 2 === 0) twang(tone, root * 4 * [1, 1.19, 1.5, 1.78][(s / 2 + Math.floor(e.n / 16)) % 4], 0.045)
}
const twang = (tone, f, v) => { tone({ f: f * 1.02, to: f, t: 0.26, type: 'sawtooth', v }); tone({ f: f * 2, t: 0.12, type: 'triangle', v: v * 0.8 }) }
const whistle = (tone, notes, v) => notes.forEach(([f, at], i) => tone({ f, to: f * 1.01, t: i === notes.length - 1 ? 0.7 : 0.15, v, at }))

export const createSounds = ({ tone, hiss }) => ({
  round: () => whistle(tone, [[659, 0], [784, 0.16], [880, 0.32], [784, 0.62]], 0.09),
  bell: () => { [1046, 1568, 2093].forEach((f) => tone({ f, t: 0.6, type: 'triangle', v: 0.2 })); tone({ f: 220, to: 70, t: 0.3, v: 0.5 }) },
  // 假招牌是「波」一聲，和真正的鐘聲不同，靠聽的也能分辨
  pop: () => { tone({ f: 300, to: 620, t: 0.09, type: 'square', v: 0.12 }); hiss({ t: 0.05, v: 0.2, f: 800 }) },
  // 致命子彈逼近：時間像被拉長的低頻與一記心跳
  brink: () => { tone({ f: 420, to: 52, t: 0.55, type: 'triangle', v: 0.3 }); hiss({ t: 0.5, v: 0.16, f: 2600, to: 200, q: 2 }); tone({ f: 70, to: 38, t: 0.2, v: 0.7, at: 0.08 }) },
  final: () => { [220, 277, 330].forEach((f, i) => tone({ f, t: 0.9, type: 'sawtooth', v: 0.06, at: i * 0.14 })); tone({ f: 82, to: 41, t: 0.7, v: 0.6 }) },
  caw: () => [0, 0.2].forEach((at) => { tone({ f: 620, to: 380, t: 0.15, type: 'sawtooth', v: 0.09, at }); hiss({ t: 0.13, v: 0.1, f: 1300, at }) }),
  roll: () => hiss({ t: 0.9, v: 0.12, f: 400, to: 1400, q: 1.4 }),
  shot: (big) => {
    hiss({ t: 0.06, v: 0.95, f: 5200, to: 900, q: 0.5 })
    hiss({ t: big ? 0.7 : 0.42, v: 0.7, f: 1500, to: 70, type: 'lowpass' })
    tone({ f: big ? 200 : 240, to: 34, t: big ? 0.4 : 0.22, v: 0.85 })
    hiss({ t: 0.5, v: 0.1, f: 900, to: 200, at: 0.16 })
    if (big) tone({ f: 1760, to: 440, t: 0.4, type: 'square', v: 0.08 })
  },
  click: () => { tone({ f: 1900, to: 900, t: 0.03, type: 'square', v: 0.13 }); tone({ f: 700, t: 0.03, type: 'square', v: 0.1, at: 0.05 }) },
  whoosh: () => hiss({ t: 0.16, v: 0.28, f: 500, to: 3200, q: 1.6 }),
  ricochet: () => { tone({ f: 3100, to: 700, t: 0.42, v: 0.13 }); hiss({ t: 0.06, v: 0.25, f: 5200 }) },
  reload: () => [0, 0.14, 0.28, 0.42].forEach((at, i) => tone({ f: 900 + i * 140, to: 600, t: 0.04, type: 'square', v: 0.1, at })),
  mash: (k) => { tone({ f: 260 + k * 420, to: 200 + k * 300, t: 0.07, type: 'square', v: 0.13 }); hiss({ t: 0.05, v: 0.22, f: 2600 }) },
  thud: () => { tone({ f: 120, to: 40, t: 0.18, v: 0.6, at: 0.5 }); hiss({ t: 0.14, v: 0.3, f: 500, to: 120, at: 0.5 }) }
})
