// 電腦對手：看到目標後隔一段反應時間才出手，偶爾會看錯，跟真人一樣會漏。
export function createBot(id, { level = 0.5, random = Math.random } = {}) {
  const seen = new Map()
  let hand = 0
  const delay = () => 0.62 - level * 0.34 + random() * 0.22

  return function think(sim, dt = 1 / 120) {
    const out = { holes: [], skill: false }
    if (sim.phase !== 'play') return out
    const s = sim.sides[id]
    hand -= dt
    const want = []
    const look = (key, hole, scale = 1, skip = false) => {
      if (!seen.has(key)) seen.set(key, { left: delay() * scale, skip })
      const k = seen.get(key)
      k.left -= dt
      if (k.left <= 0 && !k.skip) want.push({ key, hole })
    }
    if (sim.king?.state === 'up') look(`k${sim.king.show}-${sim.king.left > 0 ? sim.king.hole : 0}-${sim.time.toFixed(2)}`, sim.king.hole)
    else if (sim.sudden?.state === 'up') look(`d${sim.sudden.round}`, sim.sudden.hole)
    else {
      for (const b of sim.bombs) if (b.side === id && b.air <= 0.05) look(`b${b.uid}-${b.rally}`, b.hole, 0.9, random() > 0.93)
      s.holes.forEach((h, i) => {
        if (h.mud > 0) look(`m${i}-${Math.ceil(sim.time / 6)}`, i, 2)
        else if (h.mole?.state === 'up' && h.mole.age < 0) look(`e${h.mole.uid}`, i, 0.2, random() > 0.02 + level * 0.05) // 偶爾賭一把神預判
        else if (h.mole?.state === 'up') {
          const m = h.mole
          look(`${m.uid}-${m.hp}`, i, 1, m.type === 'chick' && random() > 0.05 + (1 - level) * 0.06)
        }
      })
    }
    if (want.length && hand <= 0) {
      out.holes.push(want[0].hole)
      seen.get(want[0].key).skip = true
      hand = 0.2 - level * 0.08
    }
    if (s.gauge >= 100) {
      const incoming = sim.pranks.some((p) => p.to === id)
      out.skill = random() < (incoming ? 0.012 * level : 0.006)
    }
    if (seen.size > 200) seen.clear()
    return out
  }
}
