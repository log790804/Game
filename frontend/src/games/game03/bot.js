// 電腦玩家：只看 sim 的公開狀態，用跟真人一樣的輸入操作。level 0~1。
import { createRandom, DT, noInput } from '../../shared/arcade/core.js'
import { RULES } from './sim.js'

export function createBot(id, { level = 0.5, seed = 5 + id * 31 } = {}) {
  const rnd = createRandom(seed)
  let aim = 0
  let ball = null
  let batAt = 0
  let think = 0.4
  let mash = 0
  let last = -1
  return (sim) => {
    const o = noInput()
    const p = sim.players[id]
    const foe = sim.players[1 - id]
    if (sim.phase !== 'fight') return o

    if (sim.tug) {
      mash -= DT
      if (mash <= 0) {
        o.attackPress = true
        mash = (0.24 - level * 0.1) * (0.7 + rnd() * 0.6)
      }
      return o
    }

    // 每一塊重新決定這次的誤差
    if (last !== p.index) {
      last = p.index
      aim = (rnd() + rnd() - 1) * (2.1 - level * 1.7)
      think = 0.1 + rnd() * (1.9 - level * 1.6)
    }
    think -= DT
    // 沒危險時先收著鋼骨；鐵球飛來、快倒或收到更急用的時候再換出來
    if (level > 0.3 && !p.swapped && think < 0.5 && p.grow >= 0.6) {
      const need = p.danger > 0 || (sim.ball?.to === id && sim.ball.time - sim.ball.t > 0.75)
      if (p.kind === 'steel' ? !need && p.hold?.kind !== 'steel' : p.hold?.kind === 'steel' && need && !p.fall) o.jump = o.jumpPress = true
    }
    // 快倒時往反方向補重量
    const lean = p.danger > 0 ? -Math.sign(p.ratio) * 0.5 : 0
    const goal = sim.topX(p) + aim + lean
    const gap = goal - p.tx
    if (Math.abs(gap) > 0.25) o.x = Math.sign(gap) * Math.min(1, Math.abs(gap))
    const hit = sim.predict(p)
    if (think <= 0 && sim.canDrop(p) && Math.abs(hit.x - goal) < 0.12) o.attack = o.attackPress = true

    if (sim.ball && sim.ball.to === id) {
      if (ball !== sim.ball) {
        ball = sim.ball
        batAt = ball.time - 0.08 + (rnd() - 0.5) * (0.42 - level * 0.28) * (1 + ball.rally * 0.18)
      }
      if (ball.t >= batAt) { o.powerPress = true; batAt = 99 }
    } else if (!sim.ball && rnd() < DT * (0.3 + level)) {
      // 領先就存大絕，落後就多丟鐵球
      if (p.gauge >= 100 || (p.gauge >= RULES.ballCost && foe.score > p.score - 2 && rnd() < 0.5)) o.powerPress = true
    }
    return o
  }
}
