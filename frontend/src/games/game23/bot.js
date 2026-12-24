// 電腦偵探。和玩家看到一樣的公開資訊，差別只在想得多快、敢不敢賭，以及會不會用記號騙人。
import { COLS, COUNT, fits, SAY } from './case.js'
import { answering, chances, known, thinking } from './sim.js'

const idle = () => ({ x: 0, y: 0, left: false, right: false, up: false, down: false, attack: false, power: false, skip: false })

// accuse／expose：多有把握才搶答；wait：各回合想多久（秒）；fool：故意劃掉懷疑對象的機率；
// bait：多容易被對手的記號帶著走；steal／dare／check：用三種技能牌的意願
const SKILL = {
  easy: { accuse: 0.97, expose: 0.97, wait: [[8, 11], [12, 17], [18, 25], [26, 42]], fool: 0, bait: 0, steal: 0, dare: 0.08, check: 0.15, step: 0.3 },
  normal: { accuse: 0.6, expose: 0.84, wait: [[6, 10], [9, 14], [13, 20], [15, 27]], fool: 0.4, bait: 0.6, steal: 0.3, dare: 0.2, check: 0.3, step: 0.2 },
  hard: { accuse: 0.45, expose: 0.74, wait: [[4, 7], [6, 11], [8, 15], [9, 17]], fool: 0.75, bait: 0.3, steal: 0.6, dare: 0.35, check: 0.35, step: 0.13 }
}

// 每句還沒驗過的證詞是假話的機率
export const doubts = (k, p) => k.clues.map((c) => (c.open ? 0 : p.reduce((a, v, i) => a + (fits(k.list, c, i) ? 0 : v), 0)))
const top = (list) => list.indexOf(Math.max(...list))

export function createBot(id, { level = 0.5, rnd = Math.random } = {}) {
  let key = ''
  let plan = null
  let clock = 0
  let next = 0
  const between = ([a, b]) => a + (b - a) * rnd()

  // 還不確定時，會被對手公開的記號影響：對手劃掉的人就比較不懷疑
  function guess(sim, s) {
    const p = chances(known(sim))
    if (!s.bait || p.filter((v) => v > 0).length < 2) return p
    const foe = sim.players[1 - id]
    const w = p.map((v, i) => v * (foe.marks.has(i) ? 1 - s.bait : foe.at.zone === 's' && foe.at.i === i ? 1 + s.bait * 0.5 : 1))
    const sum = w.reduce((a, b) => a + b, 0) || 1
    return w.map((v) => v / sum)
  }

  // 現在最值得回答的答案
  function choose(sim, s) {
    const me = sim.players[id]
    const k = known(sim)
    const p = guess(sim, s)
    const lie = doubts(k, p)
    const best = top(p)
    const sus = top(lie)
    const canLie = !me.exposed && lie[sus] > 0
    const sure = p[best] >= s.accuse
    const gain = p[best] * 3
    const pick = canLie && (sure ? p[best] < 0.99 && lie[sus] > p[best] + 0.3 : lie[sus] > gain) ? { zone: 't', i: sus } : { zone: 's', i: best }
    return { pick, ready: sure || (canLie && lie[sus] >= s.expose), p, lie, best }
  }

  function planThink(sim, s) {
    const me = sim.players[id]
    const foe = sim.players[1 - id]
    const c = choose(sim, s)
    const open = c.p.filter((v) => v > 0).length
    const at = Math.min(between(s.wait[sim.round]), Math.max(2, sim.left - 1.5))
    const out = { at, buzz: c.ready && !me.lock, card: '', aim: null, marks: [] }
    const has = (n) => me.hand.includes(n)
    if (!out.buzz && sim.round > 0) {
      if (has('dare') && !foe.lock && open > 2 && rnd() < s.dare) out.card = 'dare'
      else if (has('check') && rnd() < s.check) {
        // 驗最不確定的那一句
        const k = top(c.lie.map((v, i) => (sim.case.clues[i].open ? -1 : 0.5 - Math.abs(v - 0.5))))
        if (!sim.case.clues[k].open) Object.assign(out, { card: 'check', aim: { zone: 't', i: k } })
      } else if (has('first') && !me.lock && c.p[c.best] > s.accuse * 0.8 && rnd() < s.steal) out.card = 'first'
    }
    // 記號：新手照實劃掉，其他等級會劃掉自己真正懷疑的人，引對手跳過他
    if (!s.fool) c.p.forEach((v, i) => { if (!v && !me.marks.has(i) && !sim.case.cleared.includes(i) && rnd() < 0.4) out.marks.push(i) })
    else if (rnd() < s.fool) out.marks.push(c.best, Math.floor(rnd() * COUNT), Math.floor(rnd() * COUNT))
    out.marks = out.marks.filter((i, n, l) => l.indexOf(i) === n && !me.marks.has(i)).slice(0, 3).map((i) => ({ zone: 's', i }))
    return out
  }

  // 一步一步把游標移過去
  function walk(sim, to, inp) {
    const { at } = sim.players[id]
    if (at.zone === to.zone && at.i === to.i) return true
    const side = to.i % SAY
    let d
    if (at.zone === 't') {
      const same = to.zone === 't' && at.i % SAY === side
      d = same ? (to.i > at.i ? 'down' : 'up') : at.i % SAY ? 'left' : 'right'
    } else if (to.zone === 't') d = side ? 'right' : 'left'
    else {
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
    const me = sim.players[id]
    const now = `${sim.n}.${sim.round}.${sim.mode}.${sim.turn?.by}.${sim.case.cleared.length}.${sim.case.clues.filter((c) => c.open).length}`
    if (now !== key) { key = now; plan = null; clock = 0; next = 0 }
    clock += 1 / 120
    // 對手剛搶答：有把握時用優先牌插隊
    if (sim.mode === 'buzz' && sim.turn.by !== id && sim.turn.kind === 'buzz') {
      plan ??= { steal: me.hand.includes('first') && !me.lock && rnd() < s.steal && choose(sim, s).ready }
      if (plan.steal && clock > 0.6) { inp.playPress = true; plan.steal = false }
      return inp
    }
    if (answering(sim) && sim.turn.by === id) {
      // 被激將時不確定也得答，新手會愣比較久
      plan ??= { at: between([1.2, 2.6]), pick: choose(sim, s).pick }
      if (clock < plan.at || clock < next) return inp
      next = clock + s.step
      if (walk(sim, plan.pick, inp)) inp.powerPress = true
      return inp
    }
    if (!thinking(sim)) return inp
    plan ??= planThink(sim, s)
    if (clock < 1.2 || clock < next) return inp
    next = clock + s.step
    if (clock < plan.at) {
      const m = plan.marks[0]
      if (m && walk(sim, m, inp)) { inp.attackPress = true; plan.marks.shift(); next = clock + 0.6 + rnd() }
      return inp
    }
    if (plan.buzz) { inp.powerPress = true; plan.buzz = false; return inp }
    if (plan.card) {
      if (plan.aim && !walk(sim, plan.aim, inp)) return inp
      inp.aim = { zone: 'c', i: me.hand.indexOf(plan.card) }
      inp.playPress = true
      plan.card = ''
    }
    return inp
  }
}
