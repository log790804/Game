// 單人練習的對手：四處看、過一段時間才「發現」一處不同，被干擾時會變慢，也會點錯和上當。
import { createRandom, DT, noInput } from '../../shared/arcade/core.js'
import { RULES } from './sim.js'

export function createBot(id, { level = 0.55, seed = 11 + id } = {}) {
  const rnd = createRandom(seed)
  let puzzle = null
  let think = 0 // 離下一次發現還要幾秒
  let look = 0
  let goal = null
  let sure = null // 確定要點的那一處
  let throwAt = 0
  let at = null
  let mash = 0
  let choice = null

  const wait = (sim) => {
    const [me, foe] = [sim.players[id], sim.players[1 - id]]
    const left = sim.puzzle.diffs.filter((d) => d.by < 0).length
    // 領先時放慢、落後時加快，比分才會咬得住
    const pace = Math.max(0.6, Math.min(1.7, 1 + (me.wins - foe.wins) * 0.22 + (me.finds - foe.finds) * 0.12))
    return (13.5 - level * 8) * (0.5 + rnd()) * (1 + (RULES.diffs - left) * 0.1) * pace
  }

  return (sim) => {
    const inp = noInput()
    const me = sim.players[id]
    if (sim.phase !== 'fight') return inp
    // 選規則：看一下兩張再決定
    if (sim.mode === 'pick' && sim.pick.id === id) {
      choice ??= rnd() < 0.5 ? 0 : 1
      if (sim.t > 0.8) inp.y = choice ? -1 : 1
      inp.attackPress = sim.t > 2.2
      return inp
    }
    choice = null
    if (sim.mode === 'duel') {
      mash -= DT
      if (mash <= 0) { mash = (0.6 + rnd() * 0.8) / (3.6 + level * 4); inp.attackPress = true }
      return inp
    }
    if (sim.mode !== 'hunt') return inp
    if (sim.puzzle !== puzzle) {
      puzzle = sim.puzzle
      at = { x: me.x, y: me.y }
      sure = goal = null
      think = wait(sim) + 1
      throwAt = 1.5 + rnd() * 3
    }
    if (me.cards.length) {
      throwAt -= DT
      const coming = sim.flights.some((f) => f.by !== id)
      if (throwAt <= 0 || (coming && rnd() < DT * 1.2 * level)) { throwAt = 1.5 + rnd() * 4; inp.powerPress = true }
    }
    if (me.stun > 0) { at.x = me.x; at.y = me.y; return inp }
    // 差一點點就要圈到時被搶先，照樣按下去拼狂按
    const close = sure && sure.by === 1 - id && !sure.fought && sim.time - sure.at < 0.8 && Math.hypot(goal.x - at.x, goal.y - at.y) < 70
    if (sure && sure.by >= 0 && !close) { sure = goal = null; think = Math.max(think, wait(sim) * 0.7) }
    const hard = me.fx.peek > 0 ? 2.5 : me.fx.fog > 1 || me.fx.dark > 0 ? 0.3 : me.fx.mirror > 0 || me.fx.mosaic > 0 ? 0.45 : sim.twist === 'night' ? 0.7 : sim.twist === 'mirror' ? 0.8 : 1
    think -= DT * hard * (sim.hint ? 1 + sim.hint.t * 1.5 : 1)
    if (!sure && think <= 0) {
      const list = puzzle.diffs.filter((d) => d.by < 0)
      sure = me.decoy && rnd() < 0.6 - level * 0.3 ? { ...me.decoy, by: -1 } : (me.peek && puzzle.diffs[me.peek.i]) || (sim.hint && puzzle.diffs[sim.hint.i]) || list[Math.floor(rnd() * list.length)]
      goal = { x: sure.x + (rnd() - 0.5) * 8, y: sure.y + (rnd() - 0.5) * 8 }
      look = 0.12 + rnd() * 0.25
    }
    if (sure && sure.by === -1 && sure.i !== me.decoy?.i && !puzzle.diffs.includes(sure)) { sure = goal = null; think = 1 + rnd() * 2 } // 正要點的那一處跑掉了
    if (!goal) {
      const b = puzzle.items[Math.floor(rnd() * puzzle.items.length)].box
      goal = { x: b[0] + b[2] / 2, y: b[1] + b[3] / 2 }
      look = 0.3 + rnd() * 0.7
    }
    const dx = goal.x - at.x
    const dy = goal.y - at.y
    const d = Math.hypot(dx, dy)
    if (d > 1.5) {
      const v = Math.min(d, Math.min(330, 60 + d * 5) * DT)
      at.x += (dx / d) * v
      at.y += (dy / d) * v
    } else {
      look -= DT
      if (look <= 0) {
        if (sure) { inp.attackPress = true; look = 0.3; if (me.fog.every((f) => f < 0.5) || rnd() < 0.5) { sure = null; think = wait(sim) } }
        else if (rnd() < 0.05 * (1 - level)) { inp.attackPress = true }
        if (!sure) goal = null
      }
    }
    inp.aim = { x: at.x, y: at.y }
    return inp
  }
}
