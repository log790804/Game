// 坦克大戰的音效，全部即時合成。砲擊以低頻衝擊加上噪音尾音做出重量。
const thump = (a, f, t, v, at = 0) => a.tone({ f, to: 34, t, v, at })

const SOUNDS = {
  fire(a, e) {
    if (e.kind === 'charged') {
      if (e.perfect) [1568, 2093, 3136].forEach((f, i) => a.tone({ f, t: 0.22, type: 'triangle', v: 0.14, at: i * 0.035 }))
      thump(a, 210, 0.34, 0.75)
      a.hiss({ t: 0.36, v: 0.5, f: 1500, to: 120, type: 'lowpass' })
      a.tone({ f: 900, to: 160, t: 0.2, type: 'sawtooth', v: 0.09 })
    } else if (e.kind === 'pierce') {
      a.tone({ f: 1900, to: 180, t: 0.28, type: 'sawtooth', v: 0.15 })
      a.hiss({ t: 0.25, v: 0.3, f: 5000, to: 700 })
      thump(a, 160, 0.2, 0.4)
    } else if (e.kind === 'homing') {
      a.hiss({ t: 0.45, v: 0.32, f: 500, to: 2600, q: 1.4 })
      thump(a, 150, 0.14, 0.4)
    } else {
      thump(a, 230, 0.15, e.kind === 'triple' ? 0.6 : 0.45)
      a.hiss({ t: 0.13, v: 0.32, f: 1900, to: 260 })
    }
  },
  layMine: (a) => { a.tone({ f: 320, to: 200, t: 0.07, type: 'square', v: 0.08 }); a.tone({ f: 640, t: 0.05, type: 'square', v: 0.06, at: 0.09 }) },
  charge: (a) => a.tone({ f: 170, to: 620, t: 0.52, type: 'triangle', v: 0.12 }),
  charged: (a) => [880, 1320].forEach((f, i) => a.tone({ f, t: 0.12, type: 'square', v: 0.08, at: i * 0.05 })),
  dash: (a) => { a.hiss({ t: 0.24, v: 0.34, f: 500, to: 3000, q: 1.1 }); a.tone({ f: 120, to: 300, t: 0.16, type: 'sawtooth', v: 0.1 }) },
  hit(a, e) {
    const k = Math.min(1, e.hp / 2)
    thump(a, 280 - k * 80, 0.12 + k * 0.12, 0.5 + k * 0.25)
    a.hiss({ t: 0.08 + k * 0.08, v: 0.45, f: 3000 - k * 1000, to: 350 })
    // 金屬車體的鏗鏘聲
    a.tone({ f: 740, to: 610, t: 0.16, type: 'square', v: 0.07 })
    a.tone({ f: 1130, to: 960, t: 0.12, type: 'square', v: 0.05 })
  },
  kill(a) {
    a.hiss({ t: 0.95, v: 0.8, f: 2200, to: 70, type: 'lowpass' })
    thump(a, 170, 0.8, 0.85)
    ;[523, 659, 880].forEach((f, i) => a.tone({ f, t: 0.14, type: 'square', v: 0.08, at: 0.22 + i * 0.07 }))
  },
  boom(a, e) {
    const small = e.kind === 'meteor'
    a.hiss({ t: small ? 0.35 : 0.6, v: small ? 0.5 : 0.75, f: 1100, to: 60, type: 'lowpass' })
    thump(a, small ? 150 : 120, small ? 0.3 : 0.55, small ? 0.45 : 0.8)
  },
  baseHit: (a, e) => { thump(a, 200, 0.14, 0.35); [1570, 2090].forEach((f) => a.tone({ f, to: f * 0.92, t: 0.22 + e.n * 0.01, type: 'triangle', v: 0.09 })) },
  baseDown(a) {
    a.hiss({ t: 1.7, v: 0.9, f: 3200, to: 50, type: 'lowpass' })
    thump(a, 210, 1.5, 0.95)
    ;[2093, 1568, 1175, 784].forEach((f, i) => a.tone({ f, to: f * 0.7, t: 0.4, type: 'triangle', v: 0.13, at: i * 0.09 }))
  },
  brick: (a, e) => { a.hiss({ t: e.gone ? 0.2 : 0.08, v: e.gone ? 0.36 : 0.22, f: e.gone ? 900 : 1600, to: 240 }); if (e.gone) thump(a, 150, 0.1, 0.25) },
  bounce: (a) => a.tone({ f: 1850, to: 1250, t: 0.14, type: 'triangle', v: 0.13 }),
  shotClash: (a) => { a.hiss({ t: 0.12, v: 0.35, f: 4600, to: 1300 }); a.tone({ f: 1480, to: 700, t: 0.16, type: 'square', v: 0.08 }) },
  // 反彈對決：每多彈一次音就高一階
  deflect: (a, e) => { [1318, 1976].map((f) => f * 1.12 ** Math.min(6, e.n - 1)).forEach((f, i) => a.tone({ f, t: 0.26, type: 'triangle', v: 0.2, at: i * 0.04 })); a.hiss({ t: 0.16, v: 0.4, f: 1400, to: 5200 }) },
  ram: (a) => { thump(a, 190, 0.24, 0.75); a.hiss({ t: 0.16, v: 0.5, f: 1000, to: 200 }) },
  slam: (a, e) => thump(a, 140, 0.16, 0.25 + e.k * 0.3),
  shieldBreak: (a) => { a.hiss({ t: 0.26, v: 0.35, f: 6000, to: 2000 }); [2400, 1900, 1500].forEach((f, i) => a.tone({ f, t: 0.12, type: 'triangle', v: 0.1, at: i * 0.04 })) },
  lastStand(a) {
    a.hiss({ t: 0.8, v: 0.6, f: 300, to: 3600, q: 0.8 })
    thump(a, 240, 0.9, 0.9)
    ;[0, 0.22, 0.44].forEach((at) => { a.tone({ f: 740, t: 0.1, type: 'square', v: 0.1, at }); a.tone({ f: 988, t: 0.1, type: 'square', v: 0.1, at: at + 0.11 }) })
  },
  drop: (a) => [988, 784].forEach((f, i) => a.tone({ f, t: 0.16, type: 'triangle', v: 0.12, at: i * 0.13 })),
  land: (a) => thump(a, 130, 0.12, 0.35),
  respawn: (a) => [392, 523, 784].forEach((f, i) => a.tone({ f, t: 0.12, type: 'triangle', v: 0.12, at: i * 0.06 })),
  mark: (a) => a.tone({ f: 1500, to: 420, t: 0.6, type: 'sine', v: 0.06 })
}
const SHARED = { clash: 'clash', take: 'item', repair: 'full', super: 'superStart', gaugeFull: 'full' }

export function playSound(e, audio) {
  SOUNDS[e.type]?.(audio, e)
  if (SHARED[e.type]) audio.sfx[SHARED[e.type]]()
}
