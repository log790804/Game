// 電腦對手：用和玩家相同的輸入，看到事情後要經過反應時間才會動作。
export function createBot(id, { level = 0.5, random = Math.random } = {}) {
  const none = () => ({ attackPress: false, powerPress: false })
  const react = () => 0.4 - level * 0.16 + (random() + random() - 1) * 0.09
  let round = 0
  let drawIn = -1
  let feintAt = -1
  let foulIn = -1
  let seenFeint = false
  let seenSign = null
  let plan = null
  let shootIn = 0
  let mashIn = 0
  let phase = ''

  return function read(sim) {
    const out = none()
    const me = sim.duel[id]
    const foe = sim.duel[1 - id]
    const dt = 1 / 120
    if (sim.round !== round || (sim.phase === 'intro' && phase !== 'intro')) {
      round = sim.round
      drawIn = -1
      foulIn = -1
      plan = null
      seenFeint = false
      feintAt = random() < 0.45 ? 0.8 + random() * 2.4 : -1
    }
    if (phase !== sim.phase && sim.phase === 'live') {
      drawIn = sim.foul === id ? 9 : react()
      shootIn = 0
    }
    phase = sim.phase

    if (sim.phase === 'stand') {
      if (feintAt > 0 && sim.t >= feintAt) { feintAt = -1; out.powerPress = true }
      if (foe.act === 'feint' && !seenFeint) {
        seenFeint = true
        if (random() < 0.24 - level * 0.18) foulIn = react()
      } else if (foe.act !== 'feint') seenFeint = false
      if (sim.sign && sim.sign !== seenSign) {
        seenSign = sim.sign
        if (!sim.sign.hint && random() < (sim.sign.text === '開槍！' ? 0.3 - level * 0.2 : 0.16 - level * 0.12)) foulIn = react()
      }
      if (foulIn > 0 && (foulIn -= dt) <= 0) out.attackPress = true
    } else if (sim.phase === 'live') {
      const b = sim.bullets.filter((o) => o.from !== id && o.launched).sort((x, y) => (x.dur - x.t) - (y.dur - y.t))[0]
      if (b && plan?.uid !== b.uid) {
        // 有機會看錯節奏；子彈越快越難閃
        plan = { uid: b.uid, press: 0.02 + random() * 0.2 + (random() < 0.3 - level * 0.25 ? 0.2 : 0), miss: random() > 0.35 + level * 0.3 + b.dur * 0.6, ready: react() * 0.62 }
      }
      if (b && plan) {
        plan.ready -= dt
        if (!plan.miss && plan.ready <= 0 && b.dur - b.t <= plan.press) { out.powerPress = true; plan.miss = true }
      }
      if (drawIn > 0 && !b) {
        drawIn -= dt
        if (drawIn <= 0) { out.attackPress = true; shootIn = 0.25 + random() * 0.8 }
      } else if (!b && me.cool <= 0 && me.jam <= 0 && (shootIn -= dt) <= 0) {
        out.attackPress = true
        shootIn = (foe.act === 'recover' ? 0.05 : 0.2) + random() * 0.7
      }
    } else if (sim.phase === 'clash') {
      mashIn -= dt
      if (mashIn <= 0) { out.attackPress = true; mashIn = 0.19 - level * 0.05 + random() * 0.05 }
    }
    return out
  }
}
