// 單人練習的電腦對手，也用來跑自動平衡測試。level 0~1：越高反應越快、越少失誤。
import { BODY, DT, GROUND, RIM, STALL_W, W, multOf, RULES } from './sim.js'

export function createBot(id, { level = 0.6, random = Math.random } = {}) {
  let think = 0
  let goal = null
  let jump = 0
  let act = 0
  let brace = 0
  let seen = false
  const home = id === 0 ? 80 : W - 80

  // 粗估物件多久後落到籃口高度
  const eta = (it) => {
    const dy = GROUND - RIM - it.y
    if (dy <= 0) return it.vy < 0 ? 0.5 : 9
    return Math.max(0, it.hang) + (it.vy < 0 ? (-it.vy / it.g) * 2 : 0) + dy / Math.max(it.fall * 0.85, 120)
  }

  function choose(sim) {
    const me = sim.cats[id]
    const foe = sim.cats[1 - id]
    const n = me.basket.length
    const homeTime = Math.abs(me.x - home) / 380
    if (me.bomb) return { x: foe.x, bomb: true }
    if (n && !sim.sudden) {
      const next = sim.left <= homeTime + 1.4
      const order = sim.order
      const fills = order && me.basket.filter((t) => t === order.type).length >= RULES.orderNeed - order.got[id]
      const enough = n >= (level > 0.5 ? 10 : 6) || (n >= 5 && (homeTime < 0.5 || foe.dashIn <= 0 && Math.abs(foe.x - me.x) < 260 && random() < 0.3))
      if (next || enough || fills || me.bankMult) return { x: home, bank: true }
    }
    if (sim.melon?.landed && n < 9) return { x: sim.melon.x, melon: true }
    let best = null
    let score = 0.02
    for (const it of sim.items) {
      if (it.kind === 'bomb' || it.kind === 'shot') continue
      const t = eta(it)
      const x = it.x + it.vx * Math.min(t, 0.7)
      const run = Math.abs(x - me.x) / 400
      if (run > t + 0.5) continue
      const value = it.final ? 200 : it.kind === 'power' ? 26 : it.type === 'golden' ? 50 : it.type === sim.order?.type ? 24 : 14
      const s = value / (0.35 + Math.max(run, t))
      if (s > score) { score = s; best = { x, it } }
    }
    if (foe.basket.length >= 4 && foe.safe <= 0 && Math.abs(foe.x - me.x) < 420 && random() < 0.25 + level * 0.4) return { x: foe.x, hunt: true }
    return best ?? { x: W / 2 + (id ? 160 : -160) }
  }

  return (sim) => {
    const out = { x: 0, down: false, downPress: false, jump: jump > 0, jumpPress: false, attackPress: false, power: false, powerPress: false }
    const me = sim.cats[id]
    const foe = sim.cats[1 - id]
    jump -= DT
    act -= DT
    brace -= DT
    think -= DT
    if (sim.phase !== 'fight') return out
    if (think <= 0 || (me.bomb && !goal?.bomb)) {
      goal = choose(sim)
      goal.x += (random() - 0.5) * (1 - level) * 70
      think = 0.09 + (1 - level) * 0.22
      if (goal.bomb) act = Math.max(act, 0.2 + (1 - level) * 0.7 * random())
    }
    const hop = () => {
      if (!me.ground || jump > 0) return
      out.jumpPress = true
      jump = 0.3
      out.jump = true
    }
    const dx = goal.x - me.x
    if (Math.abs(dx) > (goal.it ? 14 : 24)) out.x = Math.sign(dx)
    // 閃開正上方與地上的炸彈
    const danger = sim.items.find((b) => b.kind === 'bomb' && b.owner !== id && !b.hang && Math.abs(b.x - me.x) < 80 && (b.rest || (b.y > 180 && b.owner < 0)))
    if (danger && random() < level) out.x = Math.sign(me.x - danger.x) || 1
    if (goal.bomb) {
      // 先拉開一點距離再丟，免得炸到自己
      if (Math.abs(foe.x - me.x) < 190) out.x = -Math.sign(foe.x - me.x) || 1
      else out.x = 0
      if (act <= 0) { out.powerPress = true; act = 0.4 }
      return out
    }
    const d = foe.x - me.x
    const level2 = Math.abs(foe.y - me.y) < 60
    if (act <= 0 && me.dashIn <= 0 && !goal.bank) {
      if (goal.melon && Math.abs(sim.melon ? sim.melon.x - me.x : 999) < 190 && Math.sign(sim.melon.x - me.x) === me.face) {
        out.attackPress = true
        act = 0.35 + (1 - level) * 0.6
      } else if (level2 && foe.safe <= 0 && foe.guard <= 0 && foe.basket.length >= 2 && Math.abs(d) < 170 && Math.abs(d) > BODY && Math.sign(d) === me.face && random() < level * 0.5) {
        out.attackPress = true
        act = 0.5 + (1 - level)
      }
    }
    if (act <= 0 && level2 && foe.safe <= 0 && me.basket.length >= 3 && foe.basket.length >= 5 && Math.abs(d) > 170 && Math.abs(d) < 420 && Math.sign(d) === me.face && random() < 0.4) {
      out.powerPress = true
      act = 0.9
    }
    // 對手衝過來時，抱緊籃子擋下，或跳起來躲開；每次衝撞只判斷一次
    const threat = foe.dash > 0 && level2 && Math.abs(d) < 260 && Math.sign(-d) === foe.face
    if (threat && !seen && me.ground && me.y >= GROUND && random() < level * 0.55) {
      out.downPress = true
      brace = 0.3
    }
    seen = threat
    if (brace > 0) out.down = true
    // 對手正抱著籃子：用丟的
    if (foe.guard > 0.1 && act <= 0 && me.basket.length && Math.abs(d) < 360 && Math.sign(d) === me.face && random() < level * 0.1) {
      out.powerPress = true
      act = 0.6
    }
    if (foe.dash > 0 && level2 && Math.abs(d) < 200 && Math.sign(-d) === foe.face && random() < 0.05 + level * 0.12) hop()
    if (goal.it && Math.abs(dx) < 40 && goal.it.y > 250 && goal.it.y < me.y - 230 && random() < 0.02) hop()
    if (goal.bank && Math.abs(me.x - (id ? W : 0)) < STALL_W - 30 && multOf(me.basket.length) >= 1) out.x = 0
    if (sim.sudden && goal.it && Math.abs(dx) < 90 && goal.it.y > GROUND - 360) hop()
    return out
  }
}
