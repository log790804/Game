// 電腦對手：用同樣的錢與冷卻，不作弊。level 0～1 決定多久想一次、會不會挑剋制的兵與把握時機。
import { noInput } from '../../shared/arcade/core.js'
import { BOT } from './balance.js'
import { ECONOMY, FRONT, GROUPS, nextUp, SKY, TOWER, TROOPS, troopsOf, whyNot } from './sim.js'

const SLOT = Object.fromEntries(TROOPS.map((t, i) => [t.id, i]))
const worth = (list) => list.reduce((sum, u) => sum + (u.t.cost * u.hp) / u.max, 0)

export function createBot(id, { level = 0.5, rnd = Math.random } = {}) {
  const lv = Math.max(0, Math.min(1, level))
  const g = (k) => BOT[k][0] + (BOT[k][1] - BOT[k][0]) * lv
  let next = 0
  let ready = 0
  let want = -1
  let pour = false // 對手正在潑湯，這一次已經考慮過要不要擋

  function pickTroop(sim, me, foes, mine) {
    if (rnd() >= g('counter')) return Math.floor(rnd() * TROOPS.length)
    const now = SKY[sim.sky.id].boost
    const score = (t) => {
      let v = 1
      for (const f of foes) {
        v += (f.t.cost / 80) * (GROUPS[t.group].beats === f.t.group ? 1 : GROUPS[f.t.group].beats === t.group ? -0.8 : 0)
        if (f.t.air && !t.hitsAir) v -= 0.5
      }
      const same = mine.filter((u) => u.kind === t.id).length
      v -= same * 0.8
      if (t.id === 'tea') v += mine.length >= 4 && !same ? 1.2 : -2
      if (t.id === 'egg' && !same) v += 0.8
      if (t.id === 'dog' && mine.length >= 3) v += 0.6
      if (t.id === 'tofu') v += foes.length >= 3 ? 0.5 : -0.8
      if (now.includes(t.id)) v += g('phaseCare')
      return v + rnd() * 0.8
    }
    const list = TROOPS.filter((t) => me.cds[t.id] <= 1).map((t) => [score(t), SLOT[t.id]]).sort((a, b) => b[0] - a[0])
    return list[0]?.[1] ?? -1
  }

  function decide(sim) {
    const me = sim.players[id]
    const foe = sim.players[1 - id]
    const mine = troopsOf(sim, id)
    const foes = troopsOf(sim, 1 - id)
    if (me.ult > 0) ready = sim.clock
    if (foe.soup > 0) {
      if (!pour && me.ult <= 0 && mine.length >= 3 && rnd() < g('dodge')) { pour = true; return { ult: 'treat' } }
      pour = true
    } else pour = false

    if (sim.clock < next) return null
    next = sim.clock + g('think')
    if (rnd() < g('idle')) return null
    const dist = (u) => Math.abs(u.x - FRONT[id])
    if (me.ult <= 0 && sim.clock - ready > g('ultDelay')) {
      if (foes.length >= g('ultMin') || foes.filter((u) => dist(u) < 4).length >= 3) return { ult: 'soup' }
      if (mine.length >= 5 && mine.filter((u) => u.hp < u.max * 0.6).length >= 3) return { ult: 'treat' }
    }
    // 對手在存錢升級、場上沒什麼兵時搶攻
    const spent = Object.entries(foe.stats.kinds).reduce((sum, [k, n]) => sum + TROOPS[SLOT[k]].cost * n, 0)
    const punish = foes.length <= 1 && sim.clock < 100 && (foe.incomeLv + foe.towerLv >= 2 || (sim.clock > 14 && spent < 120)) && rnd() < g('punish')
    if (punish) return !whyNot(sim, me, { deploy: SLOT.dog }) ? { deploy: SLOT.dog } : me.cds.dog > 0 && !whyNot(sim, me, { deploy: SLOT.ball }) ? { deploy: SLOT.ball } : null

    const income = me.incomeLv + 1 < Math.min(ECONOMY.income.length, Math.round(g('incomeLv')))
    const tower = me.towerLv + 1 < Math.min(TOWER.levels.length, Math.round(g('towerLv')))
    const what = income && (!tower || me.incomeLv <= me.towerLv) ? 'income' : tower ? 'tower' : null
    const calm = worth(mine) - worth(foes) >= -40 || !foes.some((u) => dist(u) < 10)
    if (what && sim.clock > 8 && sim.clock < 150 && calm && mine.length >= 2) {
      if (!whyNot(sim, me, { upgrade: what })) return { upgrade: what }
      if (me.money > nextUp(me, what).cost * 0.35 || rnd() < 0.5) return null
    }
    if (want < 0 || whyNot(sim, me, { deploy: want }) === 'full') want = pickTroop(sim, me, foes, mine)
    if (want < 0) return null
    const slot = want
    if (whyNot(sim, me, { deploy: slot })) { if (me.cds[TROOPS[slot].id] > 1.5) want = -1; return null }
    want = -1
    return { deploy: slot }
  }
  return (sim) => {
    const inp = { ...noInput(), left: false, right: false, up: false, skillPress: false, order: null }
    if (sim.phase === 'fight') inp.order = decide(sim)
    return inp
  }
}
