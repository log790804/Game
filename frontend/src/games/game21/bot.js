import { BALL_R, COURT, DT, moveBall, SERVE_X, spikeVelocity } from './sim.js'

const { abs, hypot, max, min, sign } = Math

// 電腦對手：只看得到玩家也看得到的資訊，並依 level（0~1）加上反應延遲與失誤。
export function createBot(id, { level = 0.5, seed = 7 } = {}) {
  let s = (seed * 9301 + id * 49297 + 1) >>> 0
  const rnd = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
  const prev = { jump: false }
  let think = 0
  let err = 0
  let plan = null
  let mind = 'spike'
  let aim = null
  let seen = ''
  let react = 0

  // 用同一份物理往前推，找出落點與可以殺球的時刻
  function predict(sim) {
    const b = { ...sim.ball }
    const dt = 1 / 60
    let hit = null
    for (let t = 0; t < 3.2; t += dt) {
      moveBall(b, dt * sim.pace)
      const mine = sign(b.x) === (id === 0 ? -1 : 1)
      if (mine && !hit && b.vy < 0 && b.y < 5.1 && b.y > 4) hit = { x: b.x, t }
      if (b.y <= BALL_R) return { x: b.x, t, mine, hit }
    }
    return { x: b.x, t: 3, mine: sign(b.x) === (id === 0 ? -1 : 1), hit }
  }

  // 試算每個方向的落點，挑一個會過網、而且離對手遠的；等級低時比較常亂選
  function pickAim(sim, me, foe) {
    const list = []
    for (const a of ['', 'forward', 'down', 'downForward', 'up', 'upForward']) {
      const b = { ...sim.ball }
      ;[b.vx, b.vy] = spikeVelocity(b, me.dir, a, me.armed)
      let t = 0
      while (b.y > BALL_R && t < 2) { moveBall(b, 1 / 60); t += 1 / 60 }
      if (sign(b.x) !== me.dir) continue
      list.push({ a, k: abs(b.x - foe.x) - t * 5 + rnd() * (9 - level * 6) })
    }
    return list.sort((x, y) => y.k - x.k)[0]?.a ?? 'upForward'
  }

  return function bot(sim) {
    const me = sim.players[id]
    const foe = sim.players[1 - id]
    const ball = sim.ball
    const o = { x: 0, down: false, jump: false, attack: false, power: false }
    if (sim.mode === 'dead' || sim.phase !== 'fight') return finish(o)

    // 對手擊球後要過一段時間才反應過來
    const tag = `${sim.rally}|${ball.kind}|${sim.mode}`
    if (tag !== seen) {
      seen = tag
      react = ball.kind === 'free' ? 0.05 : 0.3 - level * 0.2
      err = (rnd() + rnd() - 1) * (1.5 - level * 1.2)
      const r = rnd()
      mind = r < 0.5 + level * 0.3 ? 'spike' : r < 0.9 ? 'tip' : 'lob'
      aim = null
    }
    react -= DT
    think -= DT
    if (think <= 0 && react <= 0) {
      think = 0.05 + (1 - level) * 0.06
      plan = predict(sim)
    }
    if (!plan) return finish(o)
    plan.t -= DT / sim.pace
    if (plan.hit) plan.hit.t -= DT / sim.pace

    const home = -me.dir * SERVE_X
    const go = (x, slack = 0.16) => {
      const d = x - me.x
      if (abs(d) > slack) o.x = sign(d)
    }
    const near = abs(ball.x - me.x - me.dir * 0.2)

    if (!me.ground) {
      if (me.state === 'free' || me.state === 'spike') {
        const reach = near < 1.1 && ball.y > me.y + 0.9 && ball.y < me.y + 3.1
        go(ball.x - me.dir * 0.35, 0.1)
        if (reach && me.state === 'free') {
          if (ball.by === 1 - id && ball.kind !== 'free') o.power = true
          else if (mind === 'tip' && abs(ball.x) < 3.4) o.power = true
          else o.attack = true
        }
        if (reach || me.state === 'spike') {
          if (aim === null) aim = pickAim(sim, me, foe)
          const f = mind === 'lob' ? 'upForward' : aim
          o.x = f.includes('orward') ? me.dir : 0
          o.down = f.startsWith('down')
          o.jump = f.startsWith('up')
        }
      }
      return finish(o)
    }

    if (me.gauge >= 100 && !me.armed && rnd() < 0.02) { o.attack = o.power = true; return finish(o) }

    if (!plan.mine) {
      // 對手準備在網前殺球時跳起來攔
      const threat = !foe.ground && foe.vy > -2 && abs(ball.x) < 2.6 && hypot(ball.x - foe.x, ball.y - foe.y - 1.8) < 2
      if (threat && rnd() < 0.03 + level * 0.07 && abs(me.x) < 3.2) o.jump = true
      go(abs(ball.x) < 3 && !foe.ground ? me.dir * -2.4 : home * 0.82, 0.35)
      return finish(o)
    }

    const spot = plan.x + err * min(1, plan.t)
    const fast = ball.by === 1 - id && ball.kind !== 'free'
    // 來不及跑到就撲
    const dist = abs(spot - me.x)
    if (plan.t < 0.42 && dist > 1.1 + plan.t * 5 && dist < 4.6 && ball.y < 3.2) {
      o.x = sign(spot - me.x)
      o.attack = rnd() < 0.1 + level * 0.3
      return finish(o)
    }
    if (fast) {
      go(spot, 0.2)
      if (near < 1.1 && ball.y < 2.9 && rnd() < 0.08 + level * 0.4) o.power = true
      return finish(o)
    }
    const h = plan.hit
    const spikeable = h && h.t > 0.02 && abs(h.x) < 5.4 && sim.touches < 5
    if (spikeable && (sim.touches > 0 || sim.rally === 0 || abs(h.x) < 3.2)) {
      const at = h.x - me.dir * 0.45 + err * 0.25
      go(at, 0.12)
      if (h.t < 0.4 && abs(at - me.x) < 1.2) o.jump = true
      return finish(o)
    }
    go(max(-COURT + 0.5, min(COURT - 0.5, spot - me.dir * 0.25)), 0.14)
    if (near < 0.95 && ball.y < 2.7 && ball.vy < 0) {
      o.power = rnd() < 0.3
      if (sim.touches >= 3) o.x = me.dir
    }
    return finish(o)
  }

  function finish(o) {
    const r = {
      x: o.x, y: o.down ? -1 : o.jump ? 1 : 0, down: o.down, downPress: false,
      jump: o.jump, jumpPress: o.jump && !prev.jump,
      attack: o.attack, attackPress: o.attack, power: o.power, powerPress: o.power
    }
    prev.jump = o.jump
    return r
  }
}
