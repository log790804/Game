// 空戰射擊專屬音效，全部即時合成，並共用外殼的音量與靜音。
const SCALE = [0, 2, 4, 7, 9]
const note = (n, base = 330) => base * 2 ** ((SCALE[n % 5] + 12 * Math.floor(n / 5)) / 12)

export function createSounds({ tone, hiss }) {
  // 同一瞬間大量觸發時只播一次，避免爆音
  const last = {}
  const limit = (key, gap) => {
    const now = performance.now()
    if (now - (last[key] ?? -1e9) < gap) return false
    last[key] = now
    return true
  }
  return {
    shot: (id) => limit(`s${id}`, 100) && tone({ f: id ? 1250 : 1050, to: 420, t: 0.05, type: 'square', v: 0.022 }),
    spark: () => limit('k', 60) && hiss({ t: 0.025, v: 0.06, f: 5200, q: 2 }),
    // 連鎖越長音階越高
    boom(n, big) {
      if (limit('b', 28)) {
        hiss({ t: 0.16 + big * 0.22, v: 0.28 + big * 0.25, f: 1500 - big * 600, to: 90, type: 'lowpass' })
        tone({ f: 170 - big * 60, to: 38, t: 0.16 + big * 0.25, v: 0.35 + big * 0.3 })
      }
      if (n >= 2 && limit('n', 35)) tone({ f: note(Math.min(n - 2, 16)), t: 0.13, type: 'square', v: 0.075 })
    },
    send: () => limit('w', 90) && tone({ f: 420, to: 1500, t: 0.22, type: 'triangle', v: 0.08 }),
    roll: () => { hiss({ t: 0.26, v: 0.26, f: 500, to: 3200, q: 1.4 }); tone({ f: 320, to: 720, t: 0.16, type: 'triangle', v: 0.1 }) },
    reflect: () => limit('r', 45) && [1568, 2349].forEach((f, i) => tone({ f, to: f * 1.12, t: 0.16, type: 'triangle', v: 0.17, at: i * 0.03 })),
    perfect: () => { [1175, 1760, 2637].forEach((f, i) => tone({ f, t: 0.22, type: 'triangle', v: 0.2, at: i * 0.045 })); hiss({ t: 0.22, v: 0.25, f: 1800, to: 6000, q: 1.2 }) },
    counter: () => limit('c', 200) && [784, 1175].forEach((f, i) => tone({ f, to: f * 1.5, t: 0.16, type: 'square', v: 0.07, at: i * 0.07 })),
    meteor: () => { hiss({ t: 0.7, v: 0.4, f: 200, to: 1600, q: 0.8 }); tone({ f: 90, to: 260, t: 0.6, type: 'sawtooth', v: 0.16 }) },
    hurt: () => { hiss({ t: 0.35, v: 0.6, f: 2600, to: 120, type: 'lowpass' }); tone({ f: 520, to: 60, t: 0.4, type: 'sawtooth', v: 0.2 }) },
    graze: () => limit('g', 70) && tone({ f: 2900, t: 0.03, type: 'square', v: 0.025 }),
    missile: () => limit('m', 120) && hiss({ t: 0.2, v: 0.1, f: 800, to: 2400 }),
    empty: () => tone({ f: 170, to: 120, t: 0.09, type: 'square', v: 0.06 }),
    alarm: () => [0, 0.28, 0.56].forEach((at) => { tone({ f: 660, to: 440, t: 0.24, type: 'sawtooth', v: 0.09, at }) }),
    foeShot: (boss) => limit('f', 90) && tone({ f: boss ? 480 : 700, to: 240, t: 0.08, type: 'triangle', v: 0.05 }),
    bossDown: () => { for (let i = 0; i < 5; i += 1) hiss({ t: 0.5, v: 0.4, f: 1300, to: 60, type: 'lowpass', at: i * 0.09 }); tone({ f: 130, to: 26, t: 1, v: 0.7 }) }
  }
}
