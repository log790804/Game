import { muzzle, RULES, speedOf, W } from './sim.js'

// 練習用的電腦對手。level 0~1：越高瞄得越準、反彈越勤。
export function createBot(id, { level = 0.5, rng = Math.random } = {}) {
  let plan = null
  let think = 0.6
  let dodge = 0
  let dodgeT = 0
  let judged = 0
  let shieldAt = -1
  let clock = 0

  function solve(sim, me, tx, ty) {
    let best = null
    for (let angle = 34; angle <= 78; angle += 4) {
      for (let power = 12; power <= 100; power += 4) {
        const m = muzzle(me, angle)
        const v = speedOf(power)
        const hit = sim.predict({ kind: 'normal', x: m.x, y: m.y, vx: m.dx * v, vy: m.dy * v }, 3)
        if (!hit) continue
        const miss = Math.hypot(hit.x - tx, (hit.y - ty) * 0.4) + hit.t * 12 + Math.abs(angle - me.angle) * 0.7
        if (!best || miss < best.miss) best = { angle, power, miss }
      }
    }
    return best
  }

  return function control(sim) {
    const dt = 1 / 120
    clock += dt
    const me = sim.tanks[id]
    const foe = sim.tanks[1 - id]
    const out = { x: 0, up: false, down: false, fire: false, firePress: false, shield: false, shieldPress: false }
    if (sim.phase !== 'fight' || sim.freeze > 0) { plan = null; return out }

    if (me.gauge >= 100 && !me.charging && rng() < 0.012) return { ...out, fire: true, shield: true, firePress: true, shieldPress: true }

    // 防守：快打到時開盾，否則走開
    for (const s of sim.shells) {
      if (s.owner === id || !s.land || Math.abs(s.land.x - me.x) > 110 || s.id === judged) continue
      const eta = Math.hypot(s.x - me.x, s.y - me.y) / Math.hypot(s.vx, s.vy)
      if (eta > 0.42) continue
      judged = s.id
      if (rng() < level * 0.75 && me.shieldCd <= 0) shieldAt = clock + Math.max(0, eta - 0.2)
      else { dodge = s.land.x > me.x ? -1 : 1; dodgeT = 0.45 }
    }
    if (shieldAt >= 0 && clock >= shieldAt) { shieldAt = -1; out.shieldPress = true; out.shield = true }
    if (dodgeT > 0) { dodgeT -= dt; out.x = dodge }

    think -= dt
    if (!plan && think <= 0 && me.reload <= 0) {
      const c = sim.crate
      const err = (1 - level) * 190
      const aim = c && c.y > 120 && rng() < 0.3 ? { x: c.x, y: c.y } : { x: foe.x + (rng() - 0.5) * err, y: foe.y - RULES.tankH }
      plan = solve(sim, me, aim.x, aim.y)
      if (plan) plan.wander = me.x < 160 || me.x > W - 160 ? (id === 0 ? 1 : -1) : rng() < 0.5 ? -1 : 1
      think = 0.35 + rng() * (1.3 - level)
    }
    if (plan) {
      const d = plan.angle - me.angle
      if (Math.abs(d) > 1.2) { out.up = d > 0; out.down = d < 0; if (dodgeT <= 0) out.x = plan.wander * 0.8 } else {
        out.fire = true
        if (me.charging && me.chargeDir > 0 && me.power >= plan.power) { out.fire = false; plan = null }
      }
    }
    return out
  }
}
