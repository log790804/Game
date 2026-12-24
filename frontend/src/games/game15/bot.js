// 練習用電腦對手，也用於自動測試。只透過與玩家相同的輸入介面操作。
import { canEat, canSwallow, helpless, KINDS, RULES, REEFS, REEF_MAX, SHARK } from './sim.js'

export function createBot(id, { rnd = Math.random, level = 0.6 } = {}) {
  let think = 0
  let aim = { x: 0, y: 0 }
  let act = ''
  let hold = 0
  let mash = 0
  let wasPower = false

  function decide(sim, me, foe) {
    let best = 0
    let to = null
    act = ''
    const dist = (o) => Math.hypot(o.x - me.x, o.y - me.y)
    for (const f of sim.fish) {
      if (!canEat(me, f) || Math.abs(f.x) > RULES.w / 2 - 0.3) continue
      const v = (KINDS[f.kind].score + 12) / (dist(f) + 1.2)
      if (v > best) { best = v; to = f }
    }
    for (const o of sim.orbs) { const v = 45 / (dist(o) + 0.8); if (v > best) { best = v; to = o } }
    const fd = dist(foe)
    const live = foe.state === 'free' && foe.invul <= 0
    if (live && canSwallow(me, foe) && fd < 8) { const v = 260 * level / (fd + 0.8); if (v > best) { best = v; to = foe; act = 'hunt' } }
    else if (live && fd < 4 && rnd() < level * 0.8 && !canSwallow(foe, me)) { to = foe; act = 'hunt' }
    const pearl = sim.pearl
    if (pearl && pearl.by < 0 && dist(pearl) < 10) { const v = 230 * level / (dist(pearl) + 1); if (v > best) { best = v; to = pearl; act = '' } }
    else if (pearl && pearl.by === foe.id && live && !canSwallow(foe, me) && fd < 9 && 170 * level / (fd + 1) > best) { to = foe; act = 'hunt' }
    if (!to) return { x: rnd() - 0.5, y: rnd() - 0.5 }
    const lead = Math.min(0.35, dist(to) / 14)
    let x = to.x + (to.vx ?? 0) * lead - me.x
    let y = to.y + (to.vy ?? 0) * lead - me.y
    const d = Math.hypot(x, y) || 1
    x /= d
    y /= d
    if (act === 'hunt') {
      if (d < 3 && me.stamina >= 1 && !helpless(me)) act = 'dash'
      else if (d < 5.5 && me.cool <= 0 && rnd() < 0.4 * level) { act = 'suck'; hold = 60 + rnd() * 50 }
    } else if (d < 2.6 && d > me.r + 0.6 && me.stamina > 1.8 && rnd() < 0.5) act = 'dash'
    else if (d < 3 && to.kind && me.cool <= 0 && rnd() < 0.2) { act = 'suck'; hold = 50 }

    // 閃避：大魚、會吞掉自己的對手、鯊魚
    const flee = (o, r, w) => {
      const dd = Math.hypot(me.x - o.x, me.y - o.y) || 0.01
      if (dd > r) return
      const k = (1 - dd / r) * w
      x += ((me.x - o.x) / dd) * k
      y += ((me.y - o.y) / dd) * k
      if (dd < r * 0.5 && me.stamina >= 1 && rnd() < level * 0.5) act = 'dash'
    }
    if (me.rage <= 0) {
      for (const f of sim.fish) if (!canEat(me, f) && KINDS[f.kind].hunts && f.stun <= 0) flee(f, f.target === id ? 4.2 : 2.6, 3 * level + 0.6)
      if (live && canSwallow(foe, me)) flee(foe, 5, 4 * level + 0.6)
    }
    if (sim.shark && Math.abs(me.y - sim.shark.y) < SHARK.half + 1.1 && rnd() < 0.4 + level) { y += (me.y >= sim.shark.y && sim.shark.y < 2.8 ? 1 : -1) * 6; if (act === 'suck') act = '' }
    if (me.level > REEF_MAX) for (const z of REEFS) flee(z, z.r + me.r + 0.3, 1.6)
    return { x, y }
  }

  return (sim) => {
    const me = sim.players[id]
    const foe = sim.players[1 - id]
    const o = { x: 0, y: 0, attack: false, attackPress: false, power: false, powerPress: false }
    mash -= 1
    if (me.state === 'held' || me.state === 'hold' || me.bubble > 0) {
      if (mash <= 0) { mash = 12 + rnd() * (34 - level * 20); o.attackPress = true }
      if (me.state === 'hold') o.x = me.facing
      wasPower = false
      hold = 0
      return o
    }
    // 對手咬過來時有機會抓準時機閃開
    if (foe.state === 'free' && foe.dash > 0.1 && Math.hypot(foe.x - me.x, foe.y - me.y) < 2.4 && me.dash <= 0 && me.stamina >= 1 && rnd() < level * 0.035) {
      const s = rnd() < 0.5 ? -1 : 1
      o.x = -foe.ay * s
      o.y = foe.ax * s
      o.attackPress = true
      return o
    }
    think -= 1
    hold -= 1
    if (think <= 0) {
      think = 9 + rnd() * (30 - level * 22)
      if (hold <= 0) aim = decide(sim, me, foe)
      else { const k = decide(sim, me, foe); aim = act === 'dash' || Math.hypot(k.x, k.y) > 2 ? k : aim; act = 'suck' }
      const near = Math.hypot(foe.x - me.x, foe.y - me.y) < 5
      if (me.gauge >= 100 && (id === 0 ? near : near && foe.state === 'free') && rnd() < level) { o.attackPress = o.powerPress = true; act = '' }
    }
    const l = Math.hypot(aim.x, aim.y) || 1
    // 等級低時游得比較慢，也比較晚追到獵物
    const pace = Math.min(1, 0.6 + level * 0.55)
    o.x = (aim.x / l) * pace
    o.y = (aim.y / l) * pace
    if (act === 'dash') { o.attackPress = true; act = '' }
    o.power = act === 'suck' && hold > 0
    if (o.power && !wasPower) o.powerPress = true
    wasPower = o.power
    return o
  }
}
