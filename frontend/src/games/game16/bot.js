import { DT, DUNK_RANGE, HOOP_X, THREE } from './sim.js'

const spotOf = (plan) => (plan === 'three' ? THREE + 1.2 : plan === 'mid' ? 3.9 : 0)

// 電腦對手：只看得到玩家也看得到的資訊，並依 level（0~1）加上反應延遲與失誤。

export function createBot(id, { level = 0.5, seed = 7 } = {}) {
  let s = (seed * 9301 + id * 49297 + 1) >>> 0
  const rnd = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
  const prev = { jump: false, power: false }
  const react = 0.32 - level * 0.2
  let plan = 'drive'
  let planT = 0
  let release = 0.7
  let fake = false
  let think = 0
  let seenCharge = 0
  let seenDash = 0
  let mashT = 0
  let hop = 0
  let cover = 0

  return function bot(sim) {
    const me = sim.players[id]
    const foe = sim.players[1 - id]
    const ball = sim.ball
    const out = { x: 0, down: false, downPress: false, jump: false, attack: false, power: false }
    planT -= DT
    think -= DT
    hop -= DT
    cover -= DT
    const tick = think <= 0
    if (tick) think = 0.09 + (1 - level) * 0.1

    if (sim.clash) {
      mashT -= DT
      if (mashT <= 0) {
        mashT = 0.1 + (1 - level) * 0.09 + rnd() * 0.07
        out.attack = true
      }
      return finish(out)
    }

    seenCharge = foe.state === 'charge' ? seenCharge + DT : 0
    seenDash = foe.state === 'dash' ? seenDash + DT : 0
    const gap = Math.abs(foe.x - me.x)

    if (ball.holder === id) attack(out, gap, tick)
    else if (ball.holder === 1 - id) defend(out, gap, tick)
    else chase(out)
    if (hop > 0) out.jump = true
    return finish(out)

    function attack(o, near, now) {
      const dist = sim.distToHoop(me)
      if (planT <= 0 && me.state === 'free') {
        const r = rnd()
        plan = r < 0.3 ? 'drive' : r < 0.66 ? 'three' : 'mid'
        planT = 2 + rnd() * 2
        fake = rnd() < 0.3
      }
      if (me.state === 'charge') {
        o.power = true
        if (fake && me.charge > 0.35 && near < 2.4) {
          o.attack = me.dashCd <= 0
          o.x = me.dir
          fake = false
          plan = 'drive'
          planT = 1.5
          return
        }
        if (me.charge >= release) o.power = false
        return
      }
      if (now && me.gauge >= 100 && dist < 9 && rnd() < 0.4) {
        o.attack = true
        o.power = true
        return
      }
      o.x = me.dir
      // 近框起跳灌籃
      if (plan === 'drive' && dist < DUNK_RANGE + 0.4 && dist > 0.9 && me.ground && me.state === 'free' && now) hop = 0.22
      if (!me.ground && me.y > 0.4 && dist < DUNK_RANGE) {
        o.power = now
        return
      }
      if (dist < 0.9 || (spotOf(plan) && dist < 2.6)) o.x = -me.dir
      const blocked = (foe.x - me.x) * me.dir > 0 && near < 1.9
      if (blocked && now && me.dashCd <= 0 && ((foe.state === 'steal' && rnd() < 0.3 + level * 0.6) || rnd() < 0.1 + level * 0.15)) {
        o.attack = true
        return
      }
      // 被貼住時背身護球；對手衝過來就放掉
      if (foe.state === 'dash') cover = 0
      else if (blocked && now && cover <= 0 && near < 1.5 && rnd() < 0.05 + level * 0.12) cover = 0.35 + rnd() * 0.5
      if (cover > 0) {
        o.down = true
        return
      }
      const spot = spotOf(plan)
      if (spot && dist < spot && dist > 2.6 && now && me.ground && (near > 1.4 || rnd() < 0.45)) {
        startShot(o)
      } else if (sim.shotLeft < 1.4 || (sim.left < 1 && dist < 9)) startShot(o)
    }

    function startShot(o) {
      const z = sim.zone(me)
      const slip = (rnd() + rnd() - 1) * (0.34 - level * 0.24)
      release = z.c + slip
      o.power = true
    }

    function defend(o, near, now) {
      const guard = foe.x + foe.dir * 1.05
      const d = guard - me.x
      if (Math.abs(d) > 0.2) o.x = Math.sign(d)
      if (now && me.gauge >= 100 && foe.ground && gap < 6 && rnd() < 0.2) {
        o.attack = true
        o.power = true
        return
      }
      if (Math.abs(d) > 3.4 && me.dashCd <= 0 && now) o.power = true
      if (foe.shield && now && me.ground && near < 2.8 && me.dashCd <= 0 && rnd() < 0.12 + level * 0.3) {
        o.x = Math.sign(foe.x - me.x)
        o.power = true
        return
      }
      const threat = (foe.state === 'charge' && seenCharge > react + 0.05) || (foe.state === 'dunk' && foe.t > react * 0.5) || (!foe.ground && sim.distToHoop(foe) < 3)
      if (threat && near < 2.1 && me.ground && now && rnd() < 0.14 + level * 0.26) hop = 0.4
      if (!me.ground && me.y > 0.5 && now && (foe.state === 'charge' || foe.state === 'dunk')) o.attack = true
      if (me.ground && near < 1.5 && now && foe.ground && foe.state !== 'dash' && rnd() < 0.04 + level * 0.06) o.attack = true
    }

    function chase(o) {
      // 射偏的球會往籃框附近落，先去卡位
      const going = ball.kind === 'shot' ? sim.hoops[ball.by].x * 0.8 : ball.x + ball.vx * 0.35
      // 對手剛出手，跳起來封阻
      if (ball.kind === 'shot' && ball.by !== id && ball.vy > 0 && Math.abs(ball.x - me.x) < 1.8 && !me.ground && tick) {
        o.attack = true
      }
      const d = Math.max(-HOOP_X, Math.min(HOOP_X, going)) - me.x
      if (Math.abs(d) > 0.18) o.x = Math.sign(d)
      if (Math.abs(d) < 0.9 && ball.y > 2.4 && ball.y < 4 && ball.vy < 0 && (ball.kind !== 'shot' || ball.touchedRim) && tick) hop = 0.4
      // 籃框旁跳起來搶自己的籃板，按住補扣
      if (!me.ground && ball.touchedRim && sim.distToHoop(me) < DUNK_RANGE && rnd() < 0.3 + level * 0.6) o.power = true
      if (Math.abs(d) > 2.6 && ball.y < 1.5 && me.dashCd <= 0 && tick && ball.kind !== 'shot') o.power = true
    }
  }

  function finish(o) {
    const r = {
      x: o.x, down: o.down, downPress: false,
      y: 0, jump: o.jump, jumpPress: o.jump && !prev.jump,
      attackPress: o.attack,
      power: o.power, powerPress: o.power && !prev.power
    }
    prev.jump = o.jump
    prev.power = o.power
    return r
  }
}
