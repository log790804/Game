// 電腦對手：和玩家看到一樣的資訊，投籃靠「數拍子」，所以會太早或太晚放手。
// level（0~1）越高，放手越準、停頓越短、越會閃球。預設難度讓第一次玩的人常常能贏。
import { beat, DT, FAR, NEAR, THREE } from './sim.js'

export function createBot(id, { level: base = 0.5, seed = 7 } = {}) {
  let s = (seed * 9301 + id * 49297 + 1) >>> 0
  const rnd = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
  const bell = () => rnd() + rnd() - 1 // -1~1，集中在 0
  let spot = 5
  let stay = 0
  let rest = 0.6
  let release = 0
  let mean = false // 這一球想砸對手
  let castT = 0
  let mashT = 0
  let dodge = 0
  let seen = 0
  let holding = false

  return function bot(sim) {
    const me = sim.players[id]
    const foe = sim.players[1 - id]
    const out = { x: 0, y: 0, attack: false, attackPress: false, power: false, powerPress: false }
    if (sim.phase !== 'play') return out
    // 領先就放鬆、落後就認真，比分不會拉太開
    const lead = me.score - foe.score
    const level = Math.max(0.05, Math.min(1, base - lead * (lead > 0 ? 0.035 : 0.012)))

    if (me.state === 'ice') {
      mashT -= DT
      if (mashT <= 0) {
        mashT = 0.34 - level * 0.16 + rnd() * 0.1
        out.attackPress = true
      }
      return out
    }

    // 能量滿了，過一會兒才想到要用
    castT = me.gauge >= 100 ? castT + DT : 0
    if (castT > 2.6 - level * 1.6) {
      out.powerPress = true
      castT = 0
    }

    // 看到對手瞄準自己，有時會閃開
    if (foe.state === 'charge' && sim.aim(foe).hit) {
      seen += DT
      if (seen > 0.16 && dodge <= 0 && rnd() < level * 0.04) dodge = 0.35
    } else seen = 0
    dodge -= DT

    if (me.state === 'charge') {
      holding = true
      out.attack = mean ? !sim.aim(me).hit : me.chargeT < release
      if (me.chargeT > 2.4) out.attack = false
      return out
    }
    if (holding) {
      holding = false
      rest = 0.12 + (1 - level) * (0.5 + rnd() * 1.1)
      stay -= 1
    }

    if (stay <= 0) {
      stay = 2 + Math.floor(rnd() * 3)
      spot = rnd() < 0.3 + level * 0.3 ? THREE + 0.4 + rnd() * 1.2 : NEAR + 0.5 + rnd() * 1.6
    }
    if (dodge > 0) {
      out.x = Math.abs(me.x) > (NEAR + FAR) / 2 ? me.dir : -me.dir
      return out
    }
    const d = -me.dir * spot - me.x
    if (Math.abs(d) > 0.25) {
      out.x = Math.sign(d)
      return out
    }
    rest -= DT
    if (rest > 0 || me.reload > 0) return out
    out.attack = true
    mean = rnd() < 0.04 + level * 0.08
    const dist = Math.abs(sim.hoops[id].x - me.x)
    const { on, off } = beat(dist)
    release = (on + off) / 2 + bell() * (0.9 - level * 0.66)
    return out
  }
}
