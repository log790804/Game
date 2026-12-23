// 電腦玩家：會忘記牌、會猶豫、會格擋，強度由 level（0~1）決定。
import { noInput } from '../../shared/arcade/core.js'

export function createBot(id, { level = 0.55 } = {}) {
  const known = new Map() // 牌 id → 牌面
  let seen = new Set()
  let think = 0.4
  let target = null
  let reacted = null
  let deck = 0

  return (sim) => {
    const inp = { ...noInput(), bot: true }
    if (sim.decks !== deck) { deck = sim.decks; known.clear(); seen = new Set(); target = null }
    const me = sim.players[id]
    const up = sim.cards.filter((c) => !c.gone && sim.isUp(c))
    for (const c of up) {
      if (seen.has(c.id)) continue
      seen.add(c.id)
      if (sim.rnd() < Math.min(0.95, (4.5 * level) / up.length + 0.05)) known.set(c.id, `${c.rune}${c.dark}`)
    }
    for (const c of sim.cards) {
      if (!sim.isUp(c)) seen.delete(c.id)
      if (c.gone) known.delete(c.id)
      else if (c.moveT > 0.5 && sim.rnd() < 0.05) known.delete(c.id)
    }
    if (sim.phase !== 'fight') return inp

    // 防禦：攻擊快到時決定要不要擋
    const soon = sim.shots.find((s) => s.to === id && !s.clash && s.dur - s.t < 0.16)
    if (soon && reacted !== soon.id) {
      reacted = soon.id
      if (sim.rnd() < 0.2 + level * 0.4) me.botGuard = sim.time + 0.02 + sim.rnd() * 0.1
    }
    if (me.botGuard && sim.time >= me.botGuard) { me.botGuard = 0; inp.powerPress = true; return inp }
    if (me.gauge >= 100 && sim.rnd() < 0.006) { inp.attackPress = inp.powerPress = true; return inp }
    if (sim.dealing > 0 || me.lock > 0 || me.freeze > 0 || (sim.mode === 'turn' && sim.turn !== id)) return inp

    think -= 1 / 120
    if (think > 0) return inp
    const open = sim.cards.filter((c) => !c.gone && c.holder < 0 && c.moveT <= 0)
    if (!open.length) return inp
    if (target && !open.includes(target)) target = null
    if (!target) {
      const keyOf = (c) => `${c.rune}${c.dark}`
      const twin = (key, not) => open.find((c) => c !== not && known.get(c.id) === key)
      const rival = sim.players[1 - id].first
      if (rival && sim.rnd() < level) target = twin(keyOf(rival), rival)
      if (!target && me.first) target = twin(keyOf(me.first), me.first)
      if (!target && !me.first && sim.bounty) target = open.find((c) => sim.wanted(c) && known.has(c.id) && twin(keyOf(c), c))
      if (!target && !me.first) target = open.find((c) => known.has(c.id) && twin(known.get(c.id), c))
      if (!target) {
        const fresh = open.filter((c) => !known.has(c.id))
        const list = fresh.length ? fresh : open
        target = list[Math.floor(sim.rnd() * list.length)]
      }
    }
    inp.aim = target.cell
    if (me.cur === target.cell) {
      inp.attackPress = inp.attack = true
      target = null
      think = 0.3 + (1 - level) * 1.3 * (0.4 + sim.rnd())
    }
    return inp
  }
}
