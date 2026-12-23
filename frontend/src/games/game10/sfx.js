// 專屬音效：連消每多一次就高半階，兩位玩家分別略低、略高，聽得出是誰。
const NOTES = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760]

export function playSfx(e, { audio, sfx }) {
  const { tone, hiss } = audio
  const k = e.id ? 1.12 : 1
  const chord = (fs, o = {}) => fs.forEach((f, i) => tone({ f: f * k, t: 0.22, type: 'square', v: 0.08, at: i * 0.05, ...o }))
  switch (e.type) {
    case 'move': tone({ f: 330 * k, t: 0.03, type: 'square', v: 0.035 }); break
    case 'turn': e.spin ? chord([700, 1050], { t: 0.1, v: 0.07 }) : tone({ f: 440 * k, to: 620 * k, t: 0.05, type: 'triangle', v: 0.13 }); break
    case 'stuck': case 'noSkill': tone({ f: 150, to: 120, t: 0.07, type: 'square', v: 0.05 }); break
    case 'hold': tone({ f: 500 * k, to: 800 * k, t: 0.09, type: 'triangle', v: 0.14 }); break
    case 'land': tone({ f: 190 * k, to: 130, t: 0.05, v: 0.14 }); break
    case 'lock':
      if (e.dropped) { hiss({ t: 0.06, v: 0.28, f: 900, to: 220 }); tone({ f: 170 * k, to: 52, t: 0.12, v: 0.5 }) } else tone({ f: 260 * k, to: 170, t: 0.05, type: 'triangle', v: 0.16 })
      break
    case 'clear': {
      const f = NOTES[Math.min(NOTES.length - 1, e.combo - 1)]
      hiss({ t: 0.14 + e.rows.length * 0.05, v: 0.2 + e.rows.length * 0.05, f: 1400, to: 5200 })
      chord([f, f * 1.25, f * 1.5, f * 2].slice(0, e.rows.length + 1))
      if (e.big) { tone({ f: 110, to: 34, t: 0.5, v: 0.75 }); chord([f, f * 1.5, f * 2, f * 3], { t: 0.45, type: 'sawtooth', v: 0.06 }) }
      if (e.perfect) sfx.win()
      break
    }
    case 'send': tone({ f: 260 * k, to: 980 * k, t: 0.28, type: 'sawtooth', v: 0.05 + Math.min(6, e.n) * 0.012 }); hiss({ t: 0.09, v: 0.1 + e.n * 0.03, f: 1800, to: 300, at: 0.34 }); if (e.counter) sfx.parry(); break
    case 'cancel': hiss({ t: 0.1, v: 0.2, f: 3800, to: 1800 }); tone({ f: 1250 * k, t: 0.12, type: 'triangle', v: 0.14 }); break
    case 'rise': hiss({ t: 0.22, v: 0.4, f: 320, to: 120, type: 'lowpass' }); for (let i = 0; i < Math.min(5, e.n); i += 1) tone({ f: 120 + i * 18, to: 70, t: 0.09, type: 'square', v: 0.11, at: i * 0.045 }); break
    case 'gaugeFull': sfx.full(); break
    case 'skill': sfx.superStart(); break
    case 'bounce': sfx.parry(); tone({ f: 300, to: 1300, t: 0.2, type: 'square', v: 0.08 }); break
    case 'chip': sfx.guard(); break
    case 'quest': chord([784, 988, 1175, 1568], { t: 0.14, v: 0.08 }); break
    case 'questWin': sfx.win(); break
    case 'clash': sfx.clash(); break
    case 'quake': sfx.boom(); break
    case 'skillHit': tone({ f: 620, to: 130, t: 0.4, type: 'sawtooth', v: 0.14 }); hiss({ t: 0.25, v: 0.3, f: 2200, to: 300 }); break
    case 'danger': if (e.on) chord([880, 660, 880, 660], { t: 0.09, v: 0.07 }); break
    case 'ko': sfx.ko(); break
    case 'frenzy': case 'tide': case 'round': sfx.go(); break
    default:
  }
}
