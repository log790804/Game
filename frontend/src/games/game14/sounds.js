// 泡泡龍專用音效：破裂聲依數量一路升高，連鎖越多起音越高。
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28]
const note = (n, base = 523.25) => base * 2 ** (SCALE[Math.min(SCALE.length - 1, Math.max(0, n))] / 12)

export function play(e, { audio, sfx }) {
  const { tone, hiss } = audio
  switch (e.type) {
    case 'shoot':
      if (e.fire) { sfx.superStart(); hiss({ t: 0.6, v: 0.5, f: 500, to: 2400, q: 0.6 }) } else { tone({ f: 260, to: 720, t: 0.09, type: 'triangle', v: 0.26 }); hiss({ t: 0.05, v: 0.14, f: 1800 }) }
      break
    case 'swap': tone({ f: 620, to: 880, t: 0.06, type: 'square', v: 0.07 }); break
    case 'bounce': tone({ f: 420, to: 300, t: 0.05, type: 'triangle', v: 0.13 }); break
    case 'stick': tone({ f: 190, to: 110, t: 0.07, v: 0.35 }); break
    case 'pop':
      for (let i = 0; i < Math.min(12, e.cells.length); i += 1) {
        const f = note(i + Math.min(5, e.combo - 1))
        tone({ f: f * 0.6, to: f * 1.5, t: 0.07, v: 0.24, at: i * 0.04 })
        tone({ f, t: 0.13, type: 'triangle', v: 0.13, at: i * 0.04 })
      }
      hiss({ t: 0.09, v: 0.25, f: 3000, to: 900 })
      break
    case 'drop':
      for (let i = 0; i < Math.min(8, e.cells.length); i += 1) tone({ f: note(8 - i, 660), to: note(8 - i, 330), t: 0.14, type: 'triangle', v: 0.13, at: 0.15 + i * 0.05 })
      if (e.cells.length > 3) sfx.hit(Math.min(0.8, e.cells.length * 0.07))
      break
    case 'item':
      if (e.item === 'bolt') { hiss({ t: 0.3, v: 0.45, f: 6000, to: 700 }); tone({ f: 1800, to: 120, t: 0.25, type: 'sawtooth', v: 0.14 }) }
      if (e.item === 'bomb') sfx.boom()
      if (e.item === 'ink') { hiss({ t: 0.2, v: 0.45, f: 700, to: 180 }); tone({ f: 300, to: 70, t: 0.25, v: 0.35 }) }
      if (e.item === 'ice') { hiss({ t: 0.35, v: 0.3, f: 7000, to: 2400, q: 2 }); [2093, 1568, 1318].forEach((f, i) => tone({ f, t: 0.2, type: 'triangle', v: 0.13, at: i * 0.05 })) }
      break
    case 'bank': [0, 5].forEach((n, i) => tone({ f: note(n, 1046.5), t: 0.1, type: 'square', v: 0.08, at: 0.05 + i * 0.07 })); break
    case 'rainbow': [0, 2, 4, 6, 8].forEach((n, i) => tone({ f: note(n, 784), t: 0.16, type: 'triangle', v: 0.13, at: i * 0.045 })); break
    case 'quake': sfx.hit(0.9); tone({ f: 120, to: 36, t: 0.4, v: 0.5 }); hiss({ t: 0.35, v: 0.35, f: 500, to: 120 }); break
    case 'dud': tone({ f: 170, to: 130, t: 0.08, type: 'square', v: 0.07 }); break
    case 'save': [0, 3, 5, 7].forEach((n, i) => tone({ f: note(n), t: 0.22, type: 'square', v: 0.09, at: i * 0.07 })); break
    case 'thaw': hiss({ t: 0.12, v: 0.3, f: 5000, to: 2000 }); break
    case 'attack': tone({ f: 320, to: 980, t: 0.28, type: 'sawtooth', v: 0.06 + e.n * 0.005, at: 0.12 }); break
    case 'cancel': sfx.parry(); break
    case 'rain': sfx.hit(0.25 + e.n * 0.08); break
    case 'rowSoon': [0, 0.12, 0.24].forEach((at) => tone({ f: 150, t: 0.06, type: 'square', v: 0.09, at })); break
    case 'row': sfx.hit(0.35); break
    case 'gaugeFull': sfx.full(); break
    case 'fireEnd': sfx.boom(); break
    case 'allClear': [0, 2, 4, 5, 7, 9].forEach((n, i) => tone({ f: note(n), t: 0.3, type: 'square', v: 0.09, at: i * 0.06 })); break
    case 'orb': [440, 554, 440].forEach((f, i) => tone({ f, t: 0.12, type: 'square', v: 0.11, at: i * 0.1 })); break
    case 'orbHit': sfx.hit(0.5); tone({ f: 500 + Math.abs(e.lane) * 160, to: 900, t: 0.14, type: 'square', v: 0.1 }); break
    case 'orbTick': tone({ f: 980, t: 0.09, type: 'square', v: 0.13 }); break
    case 'orbBurst': sfx.boom(); break
    case 'danger': [880, 660, 880, 660].forEach((f, i) => tone({ f, t: 0.12, type: 'square', v: 0.12, at: i * 0.13 })); break
    case 'collapse': sfx.ko(); break
    default:
  }
}
