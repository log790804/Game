// 偵探對決的規則。每件案子由系統安排八句證詞，並先公布其中有幾句假話；四回合各公開兩句。
// 兩人看到的完全一樣，誰先想通誰就搶答：指出兇手，或指出一句假話。答錯就少一回合的搶答權。
import { createCore, DT } from '../../shared/arcade/core.js'
import { chances, CLUES, COLS, createCase, SAY } from './case.js'

export const RULES = {
  hp: 5, rounds: CLUES / SAY, cases: 5,
  early: 3, late: 2, lie: 1, // 破案（最後一回合前、最後一回合）與拆穿假話，對手扣的血
  buzz: 7, first: 15, dare: 8, // 搶答、優先牌、被激將時，各有幾秒可以作答
  cardHold: 0.4
}
// 技能牌：每人整場各一張
export const CARDS = [
  { id: 'first', name: '優先搶答', text: `插隊作答，有 ${RULES.first} 秒可想`, long: `立刻取得作答權，有 ${RULES.first} 秒可以想（一般搶答只有 ${RULES.buzz} 秒）。對手剛按下搶答時也能插隊` },
  { id: 'dare', name: '激將', text: `逼對手 ${RULES.dare} 秒內作答`, long: `逼對手在 ${RULES.dare} 秒內作答，答不出來或答錯，他就少一回合搶答權` },
  { id: 'check', name: '查證', text: '驗游標指的那句證詞', long: '把游標移到一句證詞上再出牌，測謊機當場公布那句是真是假' }
]
export const GRADES = [['easy', '新手'], ['normal', '老手'], ['hard', '名偵探']]
const TIME = {
  easy: { think: [12, 18, 26, 50], level: 0, lies: [2, 2, 2] },
  normal: { think: [10, 15, 22, 42], level: 0, lies: [2, 3, 3] },
  hard: { think: [8, 13, 19, 36], level: 1, lies: [3, 3, 3] }
}
export const SHOW = { deal: 2.6, reveal: 2.4, buzz: 1.15, accuse: 2.5, expose: 2.3, check: 3.6, miss: 1.7, solved: 6, cold: 5.5 }
const FIRST = 0.3
const NEXT = 0.12

export const thinking = (sim) => sim.mode === 'think'
export const answering = (sim) => sim.mode === 'answer'
// 現在可以按搶答的人
export const canBuzz = (sim, p) => thinking(sim) && !p.lock

export function createSim({ seed = 1, solo = false, grade = 'normal' } = {}) {
  const time = TIME[grade]
  const sim = createCore({ seed }, {
    solo, grade, mode: 'deal', modeT: 0, left: 0, n: 0, round: 0, case: null, act: null, turn: null, beatT: 0, beatN: 0,
    players: [0, 1].map((id) => ({
      id, hp: RULES.hp, at: { zone: 's', i: id ? COLS - 1 : 0 }, marks: new Set(), doubts: new Set(),
      lock: 0, exposed: false, hand: CARDS.map((c) => c.id), card: 0, armed: false, hold: 0, spent: false, repeat: {},
      stats: { solved: 0, wrong: 0, exposed: 0, cards: 0, dared: 0 }
    }))
  })

  const go = (mode, left = SHOW[mode]) => { sim.mode = mode; sim.modeT = 0; sim.left = left }
  const last = () => sim.round === RULES.rounds - 1

  function openCase() {
    sim.n += 1
    sim.round = 0
    const k = Math.min(3, sim.n)
    sim.case = createCase(sim.rnd, { level: Math.min(3, time.level + k), lies: time.lies[k - 1] })
    sim.act = null
    sim.turn = null
    for (const p of sim.players) {
      p.marks.clear()
      p.doubts.clear()
      Object.assign(p, { exposed: false, armed: false, at: { zone: 's', i: p.id ? COLS - 1 : 0 } })
    }
    go('deal')
    sim.emit('case', { n: sim.n, lies: sim.case.lies })
  }

  function reveal() {
    // 答錯的懲罰：當下這回合剩下的時間，加上接下來一整回合
    for (const p of sim.players) if (p.lock) { p.lock -= 1; if (!p.lock) sim.emit('free', { id: p.id }) }
    sim.case.clues = sim.case.all.slice(0, (sim.round + 1) * SAY)
    go('reveal')
    sim.emit('reveal', { round: sim.round })
  }

  function think(left = time.think[sim.round]) {
    sim.act = null
    sim.turn = null
    go('think', left)
    sim.emit('think', { round: sim.round, last: last() })
  }
  // 演出結束後接著想，至少留幾秒給另一個人
  const resume = () => think(Math.max(sim.turn?.rest ?? 0, 8))

  // 取得作答權。kind：buzz 搶答、first 優先牌、dare 被激將
  function take(id, kind, after = null) {
    sim.turn = { by: id, kind, after, rest: sim.turn?.rest ?? sim.left }
    go('buzz')
    sim.emit('buzz', { id, kind, steal: after !== null })
  }

  function hurt(p, n, why) {
    const was = p.hp
    p.hp = Math.max(0, p.hp - n)
    sim.emit('hurt', { id: p.id, n: was - p.hp, why })
  }

  const deny = (p, why) => sim.emit('deny', { id: p.id, why })

  function answer(p) {
    const { zone, i } = p.at
    if (zone === 's') {
      if (sim.case.cleared.includes(i)) return deny(p, 'clear')
      sim.act = { kind: 'accuse', by: p.id, i, right: i === sim.case.culprit, early: !last(), done: false }
      go('accuse')
      sim.emit('accuse', { id: p.id, i })
      return
    }
    const clue = sim.case.clues[i]
    if (clue.open) return deny(p, 'open')
    if (p.exposed) return deny(p, 'once')
    sim.act = { kind: 'expose', by: p.id, i, right: clue.lie, done: false }
    go('expose')
    sim.emit('expose', { id: p.id, i })
  }

  function fail(p) {
    p.lock = 2
    p.stats.wrong += 1
    if (sim.turn.kind === 'dare') sim.players[1 - p.id].stats.dared += 1
  }

  // 演出的最高點才公布結果
  function settle() {
    const a = sim.act
    const me = sim.players[a.by]
    const foe = sim.players[1 - a.by]
    a.done = true
    if (a.kind !== 'accuse') sim.case.clues[a.i].open = true
    if (a.kind === 'check') { sim.emit('checked', { ...a }); return }
    if (a.kind === 'expose') {
      if (a.right) { me.stats.exposed += 1; me.exposed = true } else fail(me)
      sim.emit('exposed', { ...a })
      if (a.right) hurt(foe, RULES.lie, 'lie')
      return
    }
    if (a.right) {
      const n = a.early ? RULES.early : RULES.late
      me.stats.solved += 1
      sim.emit('caught', { ...a, n })
      hurt(foe, n, 'case')
      return
    }
    fail(me)
    sim.case.cleared.push(a.i)
    sim.emit('wrong', { ...a, dared: sim.turn.kind === 'dare' })
  }

  function afterAct() {
    const a = sim.act
    if (a?.kind === 'accuse' && a.right) { go('solved'); sim.emit('solved', { ...a }); return }
    const dead = sim.players.find((p) => p.hp <= 0)
    if (dead) { sim.finish(1 - dead.id); return }
    // 被插隊的人：對方答錯就輪到他
    const next = sim.turn?.after
    if (next !== null && next !== undefined && !(a?.right)) {
      const { rest } = sim.turn
      sim.act = null
      sim.turn = { rest }
      take(next, 'buzz')
      return
    }
    resume()
  }

  function nextCase() {
    const [a, b] = sim.players
    const dead = sim.players.find((p) => p.hp <= 0)
    if (dead) sim.finish(1 - dead.id)
    else if (sim.n >= RULES.cases) sim.finish(a.hp === b.hp ? -1 : a.hp > b.hp ? 0 : 1)
    else openCase()
  }

  // 查證要指定一句證詞。游標不在證詞上（或用滑鼠點牌）時先舉著牌，等玩家選一句
  function playCard(p, point = false) {
    const id = p.hand[p.card]
    if (!id) return deny(p, 'empty')
    const foe = sim.players[1 - p.id]
    // 對手剛按下搶答的那一瞬間，只有優先牌能出
    const steal = sim.mode === 'buzz' && sim.turn.kind === 'buzz' && sim.turn.by === foe.id
    if (!thinking(sim) && !(steal && p.hand.includes('first'))) return deny(p, 'late')
    const use = steal ? 'first' : id
    if (use === 'first' && p.lock) return deny(p, 'lock')
    if (use === 'dare' && foe.lock) return deny(p, 'dare')
    if (use === 'check') {
      if (point || p.at.zone !== 't') { p.armed = !p.armed; sim.emit('arm', { id: p.id, on: p.armed }); return }
      if (sim.case.clues[p.at.i].open) return deny(p, 'open')
    }
    p.armed = false
    p.hand.splice(p.hand.indexOf(use), 1)
    p.card = Math.max(0, Math.min(p.card, p.hand.length - 1))
    p.stats.cards += 1
    sim.emit('card', { id: p.id, card: use, steal })
    if (use === 'first') take(p.id, 'first', steal ? foe.id : null)
    else if (use === 'dare') take(foe.id, 'dare')
    else {
      sim.turn = { rest: sim.left, after: null }
      sim.act = { kind: 'check', by: p.id, i: p.at.i, right: false, done: false }
      go('check')
      sim.emit('check', { id: p.id, i: p.at.i })
    }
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

  // 游標在左邊證詞、12 位嫌疑人、右邊證詞之間移動，兩人都能走遍整個畫面
  function step(at, d) {
    const n = sim.case.clues.length
    if (at.zone === 's') {
      const c = at.i % COLS
      if (d === 'left') return c ? { zone: 's', i: at.i - 1 } : slip(0, at.i < COLS ? 0 : 2)
      if (d === 'right') return c < COLS - 1 ? { zone: 's', i: at.i + 1 } : slip(1, at.i < COLS ? 0 : 2)
      if (d === 'up') return at.i >= COLS ? { zone: 's', i: at.i - COLS } : at
      return at.i < COLS ? { zone: 's', i: at.i + COLS } : at
    }
    const side = at.i % SAY
    const row = (at.i - side) / SAY
    if (d === 'up') return row ? { zone: 't', i: at.i - SAY } : at
    if (d === 'down') return at.i + SAY < n ? { zone: 't', i: at.i + SAY } : at
    if ((d === 'left') === !side) return at
    return { zone: 's', i: (row > 1 ? COLS : 0) + (side ? COLS - 1 : 0) }
  }
  const slip = (side, row) => ({ zone: 't', i: Math.min(row, sim.case.clues.length / SAY - 1) * SAY + side })

  function move(p, inp) {
    const before = p.at
    let at = before
    for (const d of steps(p, inp)) at = step(at, d)
    const a = inp.aim
    if (a?.zone === 's' || (a?.zone === 't' && a.i < sim.case.clues.length)) at = { zone: a.zone, i: a.i }
    if (at.zone === before.zone && at.i === before.i) return
    p.at = at
    sim.emit('move', { id: p.id })
  }

  function cards(p, inp) {
    if (inp.aim?.zone === 'c' && inp.aim.i < p.hand.length && inp.aim.i !== p.card) { p.card = inp.aim.i; p.armed = false; sim.emit('choose', { id: p.id }) }
    if (inp.playPress || inp.pointPress) { playCard(p, !!inp.pointPress); return }
    // 點一下換牌，按住出牌
    if (inp.skip) {
      if (p.spent) return
      p.hold = Math.min(1, p.hold + DT / RULES.cardHold)
      if (p.hold >= 1) { p.hold = 0; p.spent = true; playCard(p) }
      return
    }
    if (!p.spent && (p.hold > 0 || inp.skipPress) && p.hand.length > 1) { p.card = (p.card + 1) % p.hand.length; p.armed = false; sim.emit('choose', { id: p.id }) }
    p.hold = 0
    p.spent = false
  }

  function mark(p) {
    const set = p.at.zone === 's' ? p.marks : p.doubts
    if (!set.delete(p.at.i)) set.add(p.at.i)
    sim.emit('mark', { id: p.id, on: set.has(p.at.i), at: p.at })
  }

  // 配樂節拍：最後一回合變快
  function beat() {
    sim.beatT -= DT
    if (sim.beatT > 0) return
    const heat = sim.mode === 'buzz' || sim.mode === 'answer' ? 2 : sim.round === RULES.rounds - 1 ? 1 : 0
    sim.beatT += [0.135, 0.118, 0.1][heat]
    sim.emit('beat', { n: sim.beatN++, heat })
  }

  sim.update = (inputs) => {
    sim.modeT += DT
    beat()
    const live = thinking(sim) || answering(sim)
    if (live) {
      const was = Math.ceil(sim.left)
      sim.left = Math.max(0, sim.left - DT)
      if (sim.left > 0 && sim.left <= 5 && Math.ceil(sim.left) !== was) sim.emit('hurry')
    }
    // 別人作答時，自己還是可以移動、畫記號繼續想
    if (live || sim.mode === 'buzz') {
      const mode = sim.mode
      sim.players.forEach((p, i) => { move(p, inputs[i]); if (inputs[i].attackPress) mark(p) })
      for (const p of sim.rnd() < 0.5 ? sim.players : [...sim.players].reverse()) { cards(p, inputs[p.id]); if (sim.mode !== mode) return }
    } else sim.players.forEach((p, i) => { p.hold = 0; if (inputs[i].skip) p.spent = true })
    if (thinking(sim)) {
      for (const p of sim.players) {
        if (!p.armed || !inputs[p.id].powerPress) continue
        // 舉著查證牌：選到證詞就查，選別的就收回
        if (p.at.zone === 't') { p.card = p.hand.indexOf('check'); playCard(p) } else { p.armed = false; sim.emit('arm', { id: p.id, on: false }) }
        return
      }
      const list = sim.players.filter((p) => inputs[p.id].powerPress)
      list.filter((p) => p.lock).forEach((p) => deny(p, 'lock'))
      const can = list.filter((p) => !p.lock)
      // 同一瞬間按下時隨機決定誰先
      if (can.length) { take((can.length > 1 ? can[Math.floor(sim.rnd() * 2)] : can[0]).id, 'buzz'); return }
      // 兩人都不能搶答就不用等
      if (sim.players.every((p) => p.lock)) sim.left = Math.min(sim.left, 3)
      if (sim.left > 0) return
      if (last()) { go('cold'); sim.emit('cold', { i: sim.case.culprit }); return }
      sim.round += 1
      reveal()
      return
    }
    if (answering(sim)) {
      const p = sim.players[sim.turn.by]
      if (inputs[p.id].powerPress) answer(p)
      if (!answering(sim) || sim.left > 0) return
      fail(p)
      go('miss')
      sim.emit('miss', { id: p.id, dared: sim.turn.kind === 'dare' })
      return
    }
    sim.left -= DT
    if (sim.act && !sim.act.done && sim.modeT > (sim.mode === 'accuse' ? 1.35 : sim.mode === 'check' ? 2.3 : 1.1)) settle()
    if (sim.left > 0) return
    if (sim.mode === 'deal') reveal()
    else if (sim.mode === 'reveal') think()
    else if (sim.mode === 'buzz') { go('answer', RULES[sim.turn.kind]); sim.emit('answer', { id: sim.turn.by, kind: sim.turn.kind }) }
    else if (['accuse', 'expose', 'check', 'miss'].includes(sim.mode)) afterAct()
    else nextCase()
  }

  openCase()
  sim.events = []
  return sim
}

// 兩位玩家與電腦能看到的資訊都一樣：還沒驗過的證詞不知道真假
export function known(sim) {
  const c = sim.case
  return { list: c.list, lies: c.lies, cleared: c.cleared, clues: c.clues.map((k) => ({ ...k, lie: k.open ? k.lie : null })) }
}
export { chances }
