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
  let dash = 0 // 連點兩下要做出放開再按的動作

  function solve(sim, me, tx, ty, crit = false) {
    let best = null
    for (let angle = crit ? 10 : 34; angle <= (crit ? 85 : 78); angle += crit ? 1.5 : 4) {
      for (let power = crit ? 95 : 12; power <= (crit ? 95 : 88); power += 4) {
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
      if (rng() < level * 0.75 && me.shieldCd <= 0) shieldAt = clock + Math.max(0, eta - 0.12 - rng() * 0.17)
      else { dodge = s.land.x > me.x ? -1 : 1; dodgeT = 0.45; if (me.dashCd <= 0 && rng() < 0.3 + level * 0.5) dash = 9 }
    }
    if (shieldAt >= 0 && clock >= shieldAt) { shieldAt = -1; out.shieldPress = true; out.shield = true }
    for (const h of sim.hazards) {
      if (h.wait > 0 && h.wait < 0.7 && Math.abs(h.x - me.x) < 90 && dodgeT <= 0) { dodge = h.x > me.x ? -1 : 1; dodgeT = 0.5 }
    }
    if (dodgeT > 0) { dodgeT -= dt; out.x = dodge }
    if (dash > 0) { dash -= 1; out.x = dash >= 6 || dash < 3 ? dodge : 0 }

    think -= dt
    if (!plan && think <= 0 && me.reload <= 0) {
      const c = sim.crate
      const err = (1 - level) * 190
      const aim = c && c.y > 120 && rng() < 0.3 ? { x: c.x, y: c.y } : { x: foe.x + (rng() - 0.5) * err, y: foe.y - RULES.tankH }
      // 有時改用會心砲：力道固定全滿，只靠仰角瞄準
      if (rng() < level * 0.5) plan = solve(sim, me, aim.x, aim.y, true)
      if (!plan || plan.miss > 90) plan = solve(sim, me, aim.x, aim.y)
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
