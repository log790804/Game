// 接水果專用音效：每多接一顆音高就往上一階，送回果汁攤時像撥奏一樣上行。
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26]
const note = (n, base = 523.25) => base * 2 ** (SCALE[Math.min(SCALE.length - 1, Math.max(0, n))] / 12)

export function play(e, { audio, sfx }) {
  const { tone, hiss } = audio
  switch (e.type) {
    case 'jump': sfx.jump(); break
    case 'land': if (e.v > 300) sfx.land(); break
    case 'dash': hiss({ t: 0.16, v: 0.3, f: 600, to: 3200, q: 1.1 }); tone({ f: 240, to: 520, t: 0.13, type: 'triangle', v: 0.12 }); break
    case 'catch':
      // 籃子的「咚」加上依數量上升的木琴聲
      tone({ f: 210, to: 95, t: 0.07, v: 0.32 })
      tone({ f: note(e.n - 1), t: 0.17, type: 'triangle', v: 0.24 })
      tone({ f: note(e.n - 1) * 3, t: 0.05, v: 0.07 })
      if (e.fruit === 'golden') [0, 4, 7, 12].forEach((k, i) => tone({ f: 1046 * 2 ** (k / 12), t: 0.22, type: 'triangle', v: 0.13, at: 0.04 + i * 0.045 }))
      if (e.tier) sfx.full()
      break
    case 'bounce': tone({ f: 320, to: 150, t: 0.06, type: 'triangle', v: 0.06 }); break
    case 'splat': hiss({ t: e.hit ? 0.16 : 0.1, v: e.hit ? 0.4 : 0.1, f: 1500, to: 260, q: 0.7 }); if (e.hit) tone({ f: 300, to: 80, t: 0.12, v: 0.35 }); break
    case 'throw': sfx.swing(); break
    case 'throwBomb': sfx.bigSwing(); break
    case 'gotBomb': [880, 660, 880].forEach((f, i) => tone({ f, t: 0.09, type: 'square', v: 0.11, at: i * 0.08 })); break
    case 'fuse': tone({ f: e.hot ? 1500 : 1100, t: 0.035, type: 'square', v: e.hot ? 0.1 : 0.06 }); break
    case 'hurt': sfx.hit(e.how === 'boom' ? 0.6 : e.how === 'dash' ? 0.55 : 0.25); tone({ f: 640, to: 210, t: 0.24, type: 'triangle', v: 0.14, at: 0.04 }); break
    case 'clash': sfx.clash(); break
    case 'skid': hiss({ t: 0.13, v: 0.16, f: 1300, to: 420, q: 1.6 }); break
    case 'brace': tone({ f: 180, to: 260, t: 0.07, type: 'triangle', v: 0.2 }); break
    case 'guard': sfx.parry(); tone({ f: 150, to: 60, t: 0.16, v: 0.5 }); break
    case 'order': [0, 5].forEach((k, i) => tone({ f: 1175 * 2 ** (k / 12), t: 0.3, type: 'triangle', v: 0.14, at: i * 0.12 })); break
    case 'orderStep': tone({ f: 880 * 2 ** ((e.n * 4) / 12), t: 0.2, type: 'square', v: 0.09, at: 0.05 }); break
    case 'orderDone': [0, 4, 7, 12, 16].forEach((k, i) => tone({ f: 880 * 2 ** (k / 12), t: 0.24, type: 'triangle', v: 0.2, at: i * 0.055 })); break
    case 'stomp': tone({ f: 170, to: 620, t: 0.16, type: 'triangle', v: 0.32 }); if (e.n) sfx.item(); break
    case 'block': sfx.parry(); break
    case 'power': sfx.item(); if (e.power === 'freeze') { hiss({ t: 0.4, v: 0.25, f: 6500, to: 2200, q: 2 }); tone({ f: 2200, to: 1100, t: 0.35, v: 0.1 }) } break
    case 'boom': sfx.boom(); break
    case 'melon': tone({ f: 980, to: 300, t: 1.1, type: 'triangle', v: 0.12 }); break
    case 'melonLand': sfx.hit(0.9); break
    case 'melonHit': tone({ f: 190, to: 85, t: 0.13, v: 0.6 }); hiss({ t: 0.07, v: 0.25, f: 900, to: 300 }); break
    case 'melonBurst': sfx.boom(); hiss({ t: 0.5, v: 0.4, f: 2600, to: 300 }); break
    case 'bank': tone({ f: note(e.n - 1, 659.25), t: 0.14, type: 'triangle', v: 0.26 }); tone({ f: 700, to: 1500, t: 0.05, v: 0.1 }); break
    case 'banked': [0, 4, 7, 12].slice(0, e.mult + 1).forEach((k, i) => tone({ f: 784 * 2 ** (k / 12), t: 0.22, type: 'square', v: 0.08, at: i * 0.06 })); break
    case 'tick': tone({ f: 880, t: 0.1, type: 'square', v: 0.13 }); break
    case 'final': sfx.superStart(); break
    default:
  }
}
