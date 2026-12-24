// 電腦偵探。只用 known() 給的合法資訊推理：算出每位嫌疑人的可能性，再決定要不要冒險。
import { COLS, COUNT, fits } from './case.js'
import { known, thinking } from './sim.js'

const idle = () => ({ x: 0, y: 0, left: false, right: false, up: false, down: false, attack: false, power: false, skip: false })

// accuse / expose：多有把握才出手；wait：想多久（秒）；bluff：亂畫記號的機率；honest：照實畫記號
const SKILL = {
  easy: { accuse: 0.97, expose: 0.97, lie: 0.3, wait: [6, 10], final: [18, 28], bluff: 0, honest: 1, step: 0.3 },
  normal: { accuse: 0.82, expose: 0.86, lie: 0.45, wait: [4, 8], final: [8, 14], bluff: 0.35, honest: 0, step: 0.16 },
  hard: { accuse: 0.66, expose: 0.76, lie: 0.5, wait: [2.5, 6], final: [4, 7.5], bluff: 0.75, honest: 0, step: 0.1 }
}

// 每位嫌疑人是兇手的機率。q：對手每句話是假話的機率
export function belief(k, q = 0.42) {
  const w = Array.from({ length: COUNT }, (_, i) => {
    if (k.cleared.includes(i) || k.facts.some((f) => !fits(k.list, f, i)) || k.mine.some((c) => fits(k.list, c, i) === c.lie)) return 0
    let v = 1
    let wrong = 0
    for (const c of k.theirs) {
      const lie = !fits(k.list, c, i)
      if (c.lie !== null && c.lie !== lie) return 0
      if (lie) wrong += 1
      if (c.lie === null && !k.counted) v *= lie ? q : 1 - q
    }
    return k.counted && wrong !== k.lies ? 0 : v
  })
  const sum = w.reduce((a, b) => a + b, 0) || 1
  return w.map((v) => v / sum)
}

export function createBot(id, { level = 0.5, rnd = Math.random } = {}) {
  let key = ''
  let plan = null
  let clock = 0
  let habit = { lies: 2.5, all: 6 } // 對手說謊的習慣，每件案子結束後更新
  let seen = 0
  const between = ([a, b]) => a + (b - a) * rnd()

  function planPick(sim, s) {
    const k = known(sim, id)
    const p = belief(k, habit.lies / habit.all)
    // 挑最能分辨嫌疑人的問題；新手隨便挑
    const score = sim.players[id].options.map((t) => {
      const yes = p.reduce((a, v, i) => a + (t.test(k.list, i) ? v : 0), 0)
      return -Math.abs(yes - 0.5) + rnd() * (s === SKILL.easy ? 1 : 0.12)
    })
    const pick = score.indexOf(Math.max(...score))
    // 公開資訊已經能看穿的事就不騙
    const open = Array.from({ length: COUNT }, (_, i) => i).filter((i) => !k.cleared.includes(i) && k.facts.every((f) => fits(k.list, f, i)))
    const yes = open.filter((i) => sim.players[id].options[pick].test(k.list, i)).length
    const plain = yes === 0 || yes === open.length
    return { at: between([1.5, 5]), pick, lie: !plain && rnd() < s.lie, done: false }
  }

  function planThink(sim, s) {
    const k = known(sim, id)
    const me = sim.players[id]
    const p = belief(k, habit.lies / habit.all)
    const best = p.indexOf(Math.max(...p))
    const todo = []
    // 對手每句話是假話的機率
    const doubt = k.theirs.map((c) => (c.open ? 0 : p.reduce((a, v, i) => a + (fits(k.list, c, i) ? 0 : v), 0)))
    const sus = doubt.indexOf(Math.max(...doubt))
    const wait = between(sim.mode === 'final' ? s.final : s.wait) * Math.min(1, sim.left / 9 + 0.2)
    // 已經知道兇手時多半直接指認，只有名偵探會先拆穿再抓人
    const sure = p[best] >= s.accuse && me.lock <= 0
    if (!me.challenged && doubt[sus] >= s.expose && (!sure || (s === SKILL.hard && rnd() < 0.35))) todo.push({ zone: 't', i: sus, act: 'power' })
    if (sure) todo.push({ zone: 's', i: best, act: 'power' })
    // 記號：新手照實劃掉，等級高的會故意劃掉自己真正懷疑的人
    const marks = []
    if (s.honest) p.forEach((v, i) => { if (!v && !me.marks.has(i) && !k.cleared.includes(i) && rnd() < 0.5) marks.push(i) })
    else if (rnd() < s.bluff) { marks.push(best); marks.push(Math.floor(rnd() * COUNT)) }
    return {
      at: wait, todo, next: 0.6 + rnd(),
      marks: marks.filter((i, n) => marks.indexOf(i) === n && !me.marks.has(i)).slice(0, 3).map((i) => ({ zone: 's', i, act: 'attack' }))
    }
  }

  // 一步一步把游標移過去
  function walk(sim, to, inp) {
    const at = sim.players[id].at
    const out = id ? 'left' : 'right'
    const back = id ? 'right' : 'left'
    let d = ''
    if (at.zone === 't') {
      if (to.zone === 't') { if (at.k === to.i) return true; d = at.k < to.i ? 'down' : 'up' } else d = back
    } else if (to.zone === 't') d = out
    else {
      if (at.i === to.i) return true
      const dc = (to.i % COLS) - (at.i % COLS)
      d = dc ? (dc > 0 ? 'right' : 'left') : to.i > at.i ? 'down' : 'up'
    }
    inp[d] = inp[`${d}Press`] = true
    return false
  }

  return (sim) => {
    const inp = idle()
    if (sim.phase !== 'fight') return inp
    const s = SKILL[sim.solo ? sim.grade : level > 0.7 ? 'hard' : 'normal']
    const now = `${sim.n}.${sim.round}.${sim.mode}.${sim.case.cleared.length}.${sim.case.clues.flat().filter((c) => c.open).length}`
    if (now !== key) { key = now; plan = null; clock = 0 }
    clock += 1 / 120
    if (sim.mode === 'poly' && seen !== sim.n) {
      seen = sim.n
      habit = { lies: habit.lies + known(sim, id).lies, all: habit.all + 4 }
    }
    if (sim.mode === 'pick') {
      plan ??= planPick(sim, s)
      if (plan.done || clock < plan.at) return inp
      if (sim.players[id].pick !== plan.pick) { inp.downPress = true; plan.at = clock + 0.25 } else {
        inp[plan.lie ? 'powerPress' : 'attackPress'] = true
        plan.done = true
      }
      return inp
    }
    if (!thinking(sim)) return inp
    plan ??= planThink(sim, s)
    if (clock < plan.next) return inp
    const job = clock > plan.at ? plan.todo[0] : plan.marks[0]
    if (!job) {
      if (clock > plan.at && !plan.todo.length && !sim.players[id].ready && sim.mode !== 'final') { inp.skipPress = true }
      plan.next = clock + 0.4
      return inp
    }
    if (!walk(sim, job, inp)) { plan.next = clock + s.step; return inp }
    if (job.act === 'attack') { inp.attackPress = true; plan.marks.shift(); plan.next = clock + 0.4 + rnd() * 0.8 } else inp.power = true
    return inp
  }
}
