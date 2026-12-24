// 偵探對決的規則。每件案子四回合：兩人各挑一個問題並暗中決定說真話或假話，
// 公開後一起推理，隨時可以指認兇手或拆穿對手的假話。
import { createCore, DT } from '../../shared/arcade/core.js'
import { closeCase, COLS, COUNT, createCase, fits, offer, openSet } from './case.js'

export const RULES = {
  hp: 5, rounds: 4, cases: 5,
  early: 3, late: 2, wrong: 1, lie: 1, // 破案、冤枉、拆穿的扣血
  hold: 0.65, lock: 12
}
export const GRADES = [['easy', '新手'], ['normal', '老手'], ['hard', '名偵探']]
const TIME = {
  easy: { pick: 20, think: [14, 20, 24, 18], final: 60, level: 0 },
  normal: { pick: 14, think: [9, 15, 19, 12], final: 45, level: 0 },
  hard: { pick: 11, think: [8, 13, 17, 11], final: 40, level: 2 }
}
export const SHOW = { deal: 2.6, reveal: 3.4, poly: 4.4, accuse: 2.5, expose: 2.3, solved: 6.2, cold: 5.5 }
const FIRST = 0.3
const NEXT = 0.12

export const thinking = (sim) => sim.mode === 'think' || sim.mode === 'final'

export function createSim({ seed = 1, solo = false, grade = 'normal' } = {}) {
  const time = TIME[grade]
  const sim = createCore({ seed }, {
    solo, grade, mode: 'deal', modeT: 0, left: 0, n: 0, round: 0, case: null, act: null, beatT: 0, beatN: 0,
    players: [0, 1].map((id) => ({
      id, hp: RULES.hp, at: { zone: 's', i: id ? COLS - 1 : 0 }, pick: 0, lie: null, sealed: 0, marks: new Set(), doubts: new Set(),
      hold: 0, spent: true, lock: 0, ready: false, challenged: false, repeat: {}, options: [],
      stats: { solved: 0, wrong: 0, lies: 0, caught: 0, exposed: 0, fooled: 0 }
    }))
  })

  const go = (mode, left = SHOW[mode]) => { sim.mode = mode; sim.modeT = 0; sim.left = left }

  function openCase() {
    sim.n += 1
    sim.round = 0
    sim.level = Math.min(3, time.level + sim.n)
    sim.case = createCase(sim.rnd)
    sim.act = null
    for (const p of sim.players) {
      p.marks.clear()
      p.doubts.clear()
      Object.assign(p, { challenged: false, lock: 0, lie: null, sealed: 0, ready: false, hold: 0, at: { zone: 's', i: p.id ? COLS - 1 : 0 } })
    }
    go('deal')
    sim.emit('case', { n: sim.n })
  }

  function startPick() {
    // 先挑問題的人選擇較多，所以每回合隨機決定順序
    const lead = sim.players[sim.rnd() < 0.5 ? 0 : 1]
    const foe = sim.players[1 - lead.id]
    lead.options = offer(sim.case, lead.id, sim.round, sim.level, sim.rnd)
    foe.options = offer(sim.case, foe.id, sim.round, sim.level, sim.rnd, lead.options.map((t) => t.id))
    sim.players.forEach((p) => Object.assign(p, { pick: 0, lie: null, sealed: 0, hold: 0, ready: false }))
    go('pick', time.pick)
    sim.emit('pick', { round: sim.round })
  }

  // 沒有按的人視為說真話
  function reveal() {
    for (const p of sim.players) {
      const topic = p.options[p.pick]
      const lie = p.lie === true
      const fact = topic.test(sim.case.list, sim.case.culprit)
      sim.case.clues[p.id].push({ topic, says: fact !== lie, lie, open: false })
      if (lie) p.stats.lies += 1
    }
    go('reveal')
    sim.emit('reveal', { round: sim.round })
  }

  function startThink(final = false) {
    for (const p of sim.players) Object.assign(p, { ready: false, spent: true, hold: 0 })
    go(final ? 'final' : 'think', final ? time.final : time.think[sim.round])
    sim.emit('think', { final, round: sim.round })
  }

  function polygraph() {
    sim.case.counted = true
    const facts = closeCase(sim.case, sim.level)
    go('poly')
    sim.emit('poly', { counts: sim.case.clues.map((c) => c.filter((x) => x.lie).length), facts: facts.length })
  }

  function hurt(p, n, why) {
    const was = p.hp
    p.hp = Math.max(0, p.hp - n)
    sim.emit('hurt', { id: p.id, n: was - p.hp, why })
  }

  function accuse(p) {
    const i = p.at.i
    if (sim.case.cleared.includes(i)) return deny(p)
    sim.act = { kind: 'accuse', by: p.id, i, right: i === sim.case.culprit, early: !sim.case.counted, back: sim.mode, left: sim.left, done: false }
    go('accuse')
    sim.emit('accuse', { id: p.id, i })
  }

  function challenge(p) {
    const clue = sim.case.clues[1 - p.id][p.at.k]
    if (p.challenged || clue.open) return deny(p)
    p.challenged = true
    sim.act = { kind: 'expose', by: p.id, k: p.at.k, right: clue.lie, back: sim.mode, left: sim.left, done: false }
    go('expose')
    sim.emit('expose', { id: p.id, k: p.at.k })
  }

  function deny(p) { p.hold = 0; p.spent = true; sim.emit('deny', { id: p.id }) }

  // 演出的最高點才公布結果並扣血
  function settle() {
    const a = sim.act
    const me = sim.players[a.by]
    const foe = sim.players[1 - a.by]
    a.done = true
    if (a.kind === 'expose') {
      sim.case.clues[foe.id][a.k].open = true
      if (a.right) { me.stats.exposed += 1; foe.stats.caught += 1 }
      sim.emit('exposed', { ...a })
      hurt(a.right ? foe : me, RULES.lie, 'lie')
      return
    }
    if (a.right) {
      me.stats.solved += 1
      sim.emit('caught', { ...a, n: a.early ? RULES.early : RULES.late })
      hurt(foe, a.early ? RULES.early : RULES.late, 'case')
      return
    }
    me.stats.wrong += 1
    me.lock = RULES.lock
    // 對手的假話剛好指向被冤枉的人，就是中計
    a.fooled = sim.case.clues[foe.id].some((c) => c.lie && !c.open && fits(sim.case.list, c, a.i))
    if (a.fooled) foe.stats.fooled += 1
    sim.case.cleared.push(a.i)
    sim.emit('wrong', { ...a })
    hurt(me, RULES.wrong, 'wrong')
  }

  function afterAct() {
    const a = sim.act
    const dead = sim.players.find((p) => p.hp <= 0)
    if (a.kind === 'accuse' && a.right) { go('solved'); sim.emit('solved', { ...a }); return }
    if (dead) { sim.finish(1 - dead.id); return }
    sim.act = null
    for (const p of sim.players) Object.assign(p, { hold: 0, spent: true, ready: false })
    go(a.back, Math.max(a.left, 6))
  }

  function nextCase() {
    const [a, b] = sim.players
    const dead = sim.players.find((p) => p.hp <= 0)
    if (dead) sim.finish(1 - dead.id)
    else if (sim.n >= RULES.cases) sim.finish(a.hp === b.hp ? -1 : a.hp > b.hp ? 0 : 1)
    else openCase()
  }

  // 按住方向會連續移動
  function steps(p, inp) {
    const out = []
    for (const d of ['left', 'right', 'up', 'down']) {
      if (inp[`${d}Press`]) { p.repeat[d] = FIRST; out.push(d) } else if (inp[d]) {
        p.repeat[d] = (p.repeat[d] ?? FIRST) - DT
        if (p.repeat[d] <= 0) { p.repeat[d] = NEXT; out.push(d) }
      } else p.repeat[d] = FIRST
    }
    return out
  }

  function choose(p, inp) {
    let to = p.pick
    for (const d of steps(p, inp)) to = (to + (d === 'up' || d === 'left' ? 2 : 1)) % 3
    if (inp.aim?.zone === 'o') to = inp.aim.i
    if (to !== p.pick) { p.pick = to; sim.emit('choose', { id: p.id }) }
    // 可以一直改，最後一次才算；畫面只顯示「封好了」，不透露按了哪個
    if (inp.attackPress || inp.powerPress) {
      p.lie = !!inp.powerPress
      p.sealed += 1
      sim.emit('seal', { id: p.id })
    }
  }

  function move(p, inp) {
    const foe = sim.case.clues[1 - p.id]
    const out = p.id ? 'left' : 'right' // 對手證詞所在的方向
    const before = p.at
    let at = before
    for (const d of steps(p, inp)) {
      if (at.zone === 's') {
        const c = at.i % COLS
        const edge = p.id ? c === 0 : c === COLS - 1
        if (d === out && edge) at = { zone: 't', k: Math.min(foe.length - 1, at.i < COLS ? 0 : 2), i: at.i }
        else if (d === 'left' && c > 0) at = { zone: 's', i: at.i - 1 }
        else if (d === 'right' && c < COLS - 1) at = { zone: 's', i: at.i + 1 }
        else if (d === 'up' && at.i >= COLS) at = { zone: 's', i: at.i - COLS }
        else if (d === 'down' && at.i < COLS) at = { zone: 's', i: at.i + COLS }
      } else if (d === 'up') at = { ...at, k: Math.max(0, at.k - 1) }
      else if (d === 'down') at = { ...at, k: Math.min(foe.length - 1, at.k + 1) }
      else if (d !== out) at = { zone: 's', i: (at.k > 1 ? COLS : 0) + (p.id ? 0 : COLS - 1) }
    }
    const a = inp.aim
    if (a?.zone === 's') at = { zone: 's', i: a.i }
    if (a?.zone === 't' && a.id !== p.id && a.i < foe.length) at = { zone: 't', k: a.i, i: 0 }
    if (at.zone !== before.zone || at.i !== before.i || at.k !== before.k) {
      p.at = at
      p.hold = 0
      p.spent = p.spent || inp.power
      sim.emit('move', { id: p.id })
    }
  }

  function think(p, inp) {
    move(p, inp)
    p.lock = Math.max(0, p.lock - DT)
    if (inp.attackPress) {
      const set = p.at.zone === 's' ? p.marks : p.doubts
      const key = p.at.zone === 's' ? p.at.i : p.at.k
      if (!set.delete(key)) set.add(key)
      sim.emit('mark', { id: p.id, on: set.has(key), at: p.at })
    }
    if (inp.skipPress) { p.ready = !p.ready; sim.emit('ready', { id: p.id, on: p.ready }) }
    // 長按出手：對人是指認，對證詞是拆穿
    if (!inp.power) { p.hold = 0; p.spent = false; return }
    if (p.spent) return
    const blocked = p.at.zone === 's' ? p.lock > 0 || sim.case.cleared.includes(p.at.i) : p.challenged || sim.case.clues[1 - p.id][p.at.k].open
    if (blocked) { deny(p); return }
    if (!p.hold) sim.emit('aim', { id: p.id, at: p.at })
    p.hold = Math.min(1, p.hold + DT / RULES.hold)
  }

  // 配樂節拍：測謊後變快
  function beat() {
    sim.beatT -= DT
    if (sim.beatT > 0) return
    const heat = sim.mode === 'final' ? (sim.left < 12 ? 2 : 1) : 0
    sim.beatT += [0.135, 0.118, 0.1][heat]
    sim.emit('beat', { n: sim.beatN++, heat })
  }

  sim.update = (inputs) => {
    sim.modeT += DT
    beat()
    if (thinking(sim) || sim.mode === 'pick') {
      const was = Math.ceil(sim.left)
      sim.left = Math.max(0, sim.left - DT)
      if (sim.left > 0 && sim.left <= 5 && Math.ceil(sim.left) !== was) sim.emit('hurry')
    }
    if (sim.mode === 'pick') {
      sim.players.forEach((p, i) => choose(p, inputs[i]))
      // 兩人都封好後留一點時間反悔
      if (sim.players.every((p) => p.sealed) && sim.left > 1.2) sim.left = 1.2
      if (sim.left <= 0) reveal()
      return
    }
    if (thinking(sim)) {
      sim.players.forEach((p, i) => think(p, inputs[i]))
      const full = sim.players.filter((p) => p.hold >= 1)
      if (full.length) {
        // 同一瞬間出手時隨機決定誰先
        const p = full.length > 1 ? full[Math.floor(sim.rnd() * 2)] : full[0]
        for (const q of sim.players) { q.hold = 0; q.spent = true }
        if (p.at.zone === 's') accuse(p)
        else challenge(p)
        return
      }
      if (sim.left > 0 && !sim.players.every((p) => p.ready)) return
      if (sim.mode === 'final') { go('cold'); sim.emit('cold', { i: sim.case.culprit }); return }
      if (sim.round === RULES.rounds - 1) { polygraph(); return }
      sim.round += 1
      startPick()
      return
    }
    sim.left -= DT
    if (sim.act && !sim.act.done && sim.modeT > (sim.mode === 'accuse' ? 1.35 : 1.1)) settle()
    if (sim.left > 0) return
    if (sim.mode === 'deal') startPick()
    else if (sim.mode === 'reveal') startThink()
    else if (sim.mode === 'poly') startThink(true)
    else if (sim.mode === 'accuse' || sim.mode === 'expose') afterAct()
    else nextCase()
  }

  openCase()
  sim.events = []
  return sim
}

// 某位玩家合法知道的資訊；電腦對手只能用這個
export function known(sim, me) {
  const c = sim.case
  const foe = 1 - me
  return {
    list: c.list, cleared: c.cleared, facts: c.facts, counted: c.counted,
    mine: c.clues[me],
    theirs: c.clues[foe].map(({ topic, says, open, lie }) => ({ topic, says, open, lie: open ? lie : null })),
    lies: c.counted ? c.clues[foe].filter((x) => x.lie).length : null
  }
}
export { COUNT, openSet }
