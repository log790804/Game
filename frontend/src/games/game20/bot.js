// 練習用電腦對手，也用於自動測試。只透過和玩家相同的輸入操作。
import { MOVES } from './moves.js'

export function createBot(id, { rnd = Math.random, level = 0.6 } = {}) {
  let wait = 0
  let x = 0
  let guard = 0
  let wasDown = false
  let queue = []
  let mash = 0

  return (sim) => {
    const me = sim.fighters[id]
    const foe = sim.fighters[1 - id]
    const o = { x: 0, down: false, downPress: false, jumpPress: false, attackPress: false, powerPress: false, skillPress: false }
    const dx = foe.x - me.x
    const d = Math.abs(dx)
    const to = Math.sign(dx) || 1

    if (sim.phase === 'select') {
      wait -= 1
      if (wait <= -40) { wait = rnd() * 50; if (rnd() < 0.4) o.attackPress = true; else o.x = 1 }
      return o
    }
    if (sim.duel || me.state === 'dizzy') {
      mash -= 1
      if (mash <= 0) { o[rnd() < 0.5 ? 'attackPress' : 'powerPress'] = true; mash = 12 + rnd() * (16 - level * 8) }
      return o
    }
    if ((me.state === 'hit' || me.state === 'air') && me.gauge >= 100 && foe.combo > 2 && rnd() < 0.006 * level) { o.skillPress = true; return o }
    if (me.state === 'grabbed' && rnd() < 0.02 * level) { o.attackPress = o.powerPress = true; return o }

    wait -= 1
    guard -= 1
    if (queue.length && queue[0].at <= 0) {
      const k = queue.shift()
      Object.assign(o, k.press)
      if (k.press.down) o.downPress = !wasDown
    } else if (queue.length) queue[0].at -= 1
    else if (wait <= 0) {
      wait = 7 + rnd() * 14 + (1 - level) * 26
      x = 0
      const r = rnd()
      const threat = (foe.state === 'attack' && d < MOVES[foe.move].reach + 60) || (['special', 'airSkill', 'ultimate'].includes(foe.state) && d < 420) || sim.shots.some((s) => s.by !== id && Math.abs(s.x - me.x) < 190)
      const bomb = sim.bomb && Math.abs(sim.bomb.x - me.x) < 280 ? sim.bomb : null
      if (sim.item && Math.abs(sim.item.x - me.x) < 260 && r < 0.4) x = Math.sign(sim.item.x - me.x)
      else if (threat && r < level) { if (sim.shots.some((s) => s.kind === 'quake' && s.by !== id) && me.ground) o.jumpPress = true; else guard = 26 + rnd() * 20 }
      else if (bomb && r < 0.75) {
        // 炸彈在旁邊就打過去，太遠就走近；快爆了先躲開
        const near = Math.abs(bomb.x - me.x)
        if (bomb.fuse < 0.8 && bomb.by !== 1 - id) x = -Math.sign(bomb.x - me.x) || -to
        else if (near < 100 && bomb.y < 90 && Math.sign(bomb.x - me.x) === me.face) o[r < 0.4 ? 'attackPress' : 'powerPress'] = true
        else x = Math.sign(bomb.x - me.x)
      } else if (!me.ground && me.gauge >= 100 && d < 260 && r < 0.4) o.skillPress = true
      else if (foe.state === 'down' || foe.state === 'rise') x = d < 130 ? -to : 0
      else if (me.gauge >= 300 && d < 330 && foe.ground && r < 0.35) { o.down = true; o.downPress = true; o.skillPress = true }
      else if (me.gauge >= 100 && r < 0.13 && (me.kind === 'volt' ? d > 200 : d < 250)) o.skillPress = true
      else if (d < 98) {
        if (foe.state === 'air' && r < 0.6) { o.attackPress = true; o.down = true }
        else if (r < 0.42) queue = [{ at: 0, press: { attackPress: true } }, { at: 16, press: { attackPress: true } }, { at: 18, press: rnd() < 0.5 ? { attackPress: true } : { powerPress: true } }]
        else if (r < 0.54) o.powerPress = true
        else if (r < 0.62) { o.down = true; o.powerPress = true }
        else if (r < 0.68) { o.down = true; o.attackPress = true }
        else if (r < (foe.state === 'guard' ? 0.95 : 0.76)) o.attackPress = o.powerPress = true
        else if (r < 0.88) guard = 24
        else x = -to
      } else {
        x = to
        if (r < 0.1) o.jumpPress = true
        else if (!me.ground && d < 160 && r < 0.7) o[r < 0.4 ? 'powerPress' : 'attackPress'] = true
        else if (d > 170 && r < 0.34) queue = [{ at: 0, press: {} }, { at: 3, press: { x: to } }, { at: 3, press: {} }, { at: 3, press: { x: to } }, { at: 9, press: rnd() < 0.5 ? { attackPress: true, x: to } : rnd() < 0.5 ? { powerPress: true, x: to } : { x: to } }]
        else if (d < 190 && r < 0.42) o.powerPress = true
        else if (r > 0.86) x = 0
      }
    }
    if (!o.x && !queue.length) o.x = x
    if (guard > 0) { o.down = true; o.downPress = o.downPress || !wasDown; o.x = 0 }
    wasDown = o.down
    return o
  }
}
