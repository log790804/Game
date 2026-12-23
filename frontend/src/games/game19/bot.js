// 練習用電腦對手，也用於自動測試。只透過與玩家相同的輸入介面操作。
export function createBot(id, { rnd = Math.random, level = 0.6 } = {}) {
  let think = 0
  let plan = { x: 0 }
  let holdPower = 0
  let jumpHold = 0
  const out = () => ({ x: 0, down: false, downPress: false, jump: false, jumpPress: false, attackPress: false, power: false, powerPress: false })
  let wasDown = false

  return (sim) => {
    const me = sim.fighters[id]
    const foe = sim.fighters[1 - id]
    const o = out()
    think -= 1
    jumpHold -= 1
    holdPower -= 1
    const dx = foe.x - me.x
    const dy = foe.y - me.y
    const dist = Math.abs(dx)
    const off = Math.abs(me.x) > 7.4 && !me.ground

    const reach = id === 0 ? 5 : 8
    if (me.gauge >= 100 && me.state === 'free' && foe.invul <= 0 && !foe.out && foe.respawn <= 0 && dist < reach && Math.abs(dy) < 0.8 && rnd() < 0.03 * level) {
      o.x = 0
      if (Math.sign(dx) !== me.facing) o.x = Math.sign(dx)
      else o.attackPress = o.powerPress = true
      o.power = false
      wasDown = false
      return o
    }

    if (me.state === 'hang' || me.state === 'perch') {
      o.x = me.t > 0.3 ? -Math.sign(me.x) : 0
    } else if (off) {
      // 回場：往內移動、二段跳、最後用空中重擊
      o.x = -Math.sign(me.x)
      if (me.vy < -2 && me.state === 'free' && think <= 0) {
        if (me.jumps > 0) { o.jumpPress = true; jumpHold = 40 }
        else if (me.airPower && me.y < -0.5) { o.powerPress = true; holdPower = 12 }
        think = 14
      }
    } else if (think <= 0) {
      think = Math.round(10 + (1 - level) * 26 + rnd() * 14)
      const r = rnd()
      plan = { x: 0 }
      const threat = foe.state === 'attack' || foe.state === 'charge'
      if (foe.out || foe.respawn > 0 || foe.invul > 0.3) plan.x = -Math.sign(me.x) * (Math.abs(me.x) > 1 ? 1 : 0)
      else if (dist < 2 && Math.abs(dy) < 1.4) {
        if (threat && r < level * 0.55) { plan.guard = true; think = 24 }
        else if (r < 0.45 && me.ground && r > 0.36) { o.attackPress = true; plan.down = true; think = 12 }
        else if (r < 0.62) { o.attackPress = true; plan.x = Math.sign(dx) * 0.6; think = 9 }
        else if (r < 0.8) { o.powerPress = true; holdPower = 14 + rnd() * 50 * (foe.state === 'dizzy' ? 2 : 1); o.x = Math.sign(dx) }
        else plan.x = -Math.sign(dx)
      } else {
        plan.x = Math.sign(dx)
        if (dy > 1.6 || r < 0.18) { o.jumpPress = true; jumpHold = 34 }
        else if (!me.ground && dist < 1 && dy < -1.4) { o.attackPress = true; plan.down = true }
        else if (dist < 5 && dist > 2.5 && Math.abs(dy) < 0.6 && r > 0.9 && me.ground) { o.powerPress = true; plan.down = true; think = 12 }
        else if (dist < 3.6 && r > 0.8) { o.powerPress = true; holdPower = 30 }
      }
      // 不要自己跑出場外
      if (me.x + plan.x * 2 > 7.2) plan.x = Math.min(0, plan.x)
      if (me.x + plan.x * 2 < -7.2) plan.x = Math.max(0, plan.x)
      if ((o.attackPress || o.powerPress) && plan.down) o.down = true
    }
    if (!off) {
      o.x = o.x || plan.x || 0
      if (plan.guard && me.ground) { o.down = true; o.x = 0 }
      else if (plan.down) o.down = true
    }
    o.power = holdPower > 0
    o.jump = jumpHold > 0
    o.downPress = o.down && !wasDown
    wasDown = o.down
    return o
  }
}
