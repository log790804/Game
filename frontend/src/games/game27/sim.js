// 成語接龍炸彈的規則。拿著炸彈的人從四個成語裡選出「接得上、又沒有錯字」的那一個，接對就把炸彈丟給對手。
// 每丟一次引信就短一點，燒完時炸彈在誰手上，誰就少一顆心。沒拿炸彈的人也能搶答，讓對手的引信燒掉一截。
import { createCore, DT, gain } from '../../shared/arcade/core.js'
import { DEEP, misspell, usePack } from './words.js'

export const RULES = {
  hearts: 3,
  fuse: 10, round: 1, shrink: 0.94, floor: 1.4, // 第一手幾秒、每回合少幾秒、每丟一次剩幾成、最短幾秒
  slip: 1.2, stun: 0.5, // 接錯：引信燒掉幾秒、停頓幾秒
  snipe: 1.2, // 搶答：答對燒掉對手幾秒；答錯則是自己下一手少幾秒
  gain: 20, quick: 10, snipeGain: 14, // 能量：接對、用不到四成時間就接對、搶答成功
  ink: 3.6, blot: 0.9 // 潑墨持續幾秒、每隔多久換一個字遮
}
export const DIRS = ['left', 'up', 'right', 'down']
const SHOW = { intro: 1.7, pass: 0.62, boom: 3.4 }

export const holding = (sim) => sim.mode === 'hold'
export const fuseAt = (round, n) => Math.max(RULES.floor, (RULES.fuse - (round - 1) * RULES.round) * RULES.shrink ** n)

const shuffle = (list, rnd) => {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i -= 1) { const k = (rnd() * (i + 1)) | 0; [a[i], a[k]] = [a[k], a[i]] }
  return a
}

export function createSim({ seed = 1, solo = false, pack = 'common' } = {}) {
  const book = usePack(pack)
  const sim = createCore({ seed }, {
    solo, pack, mode: 'wait', modeT: 0, round: 0, n: 0, total: 0, holder: 0,
    from: null, need: '', card: null, fuse: 0, fuseMax: 1, fresh: false, answer: '', loser: -1,
    players: [0, 1].map((id) => ({
      id, hearts: RULES.hearts, gauge: 0, bad: [], stun: 0, ink: 0, inkNext: false, debt: 0, sniped: 0, combo: 0,
      stats: { links: 0, wrong: 0, snipes: 0, missed: 0, inks: 0, best: 0, fast: 0 }
    }))
  })
  const { rnd } = sim
  const seen = new Set()
  const one = (list) => list[(rnd() * list.length) | 0]
  const go = (mode) => { sim.mode = mode; sim.modeT = 0 }

  function openWord() {
    const open = () => book.starts.filter((w) => !seen.has(w.text) && book.from(w.text[3]).some((n) => n !== w && !seen.has(n.text)))
    let list = open()
    if (!list.length) { seen.clear(); list = open() }
    const w = one(list)
    seen.add(w.text)
    return w
  }
  // 接得上而且還沒出現過的成語；優先選後面還能接很久的
  function nextWord(ch) {
    const list = book.from(ch).filter((w) => !seen.has(w.text))
    const deep = Math.min(DEEP - 2, Math.max(-1, ...list.map(book.depth)))
    return one(list.filter((w) => book.depth(w) >= deep)) ?? null
  }

  // 錯字陷阱的數量：一開始只要找對開頭，越接越多，最後三個都是錯字版
  function traps() {
    const k = sim.n + (sim.round - 1) * 2 + (pack === 'all' ? 3 : 0)
    return k < 2 ? 0 : k < 5 ? 1 : k < 10 ? 2 : 3
  }
  function deal() {
    let right = nextWord(sim.from.text[3])
    if (!right) {
      sim.from = openWord()
      sim.fresh = true
      right = nextWord(sim.from.text[3])
    }
    const ch = sim.need = sim.from.text[3]
    const list = [{ text: right.text, word: right, ok: true }]
    const has = (t) => list.some((x) => x.text === t)
    // 同一個成語最多出一個錯字版，免得只比對就看得出來
    const pool = shuffle(book.from(ch).filter((w) => w.typos.length), rnd).slice(0, traps())
    for (const w of pool) {
      const t = one(w.typos)
      list.push({ text: misspell(w, t), word: w, ok: false, typo: t, real: w.text })
    }
    // 其餘用開頭接不上的真成語，優先挑裡面也有這個字的
    const near = shuffle(book.list.filter((w) => w.text[0] !== ch && w.text.includes(ch) && w !== sim.from), rnd).slice(0, 2)
    for (const w of [...near, ...Array.from({ length: 12 }, () => one(book.list))]) {
      if (list.length < 4 && w.text[0] !== ch && w !== sim.from && !has(w.text)) list.push({ text: w.text, word: w, ok: false })
    }
    sim.card = shuffle(list, rnd)
  }

  // 輪到 id 拿炸彈
  function give(id) {
    const p = sim.players[id]
    sim.holder = id
    sim.fuseMax = fuseAt(sim.round, sim.n)
    sim.fuse = Math.max(Math.min(1, sim.fuseMax), sim.fuseMax - p.debt)
    p.debt = 0
    p.ink = p.inkNext ? RULES.ink : 0
    p.inkNext = false
    for (const q of sim.players) Object.assign(q, { bad: [], stun: 0, sniped: 0 })
    go('hold')
    sim.emit('hold', { id, fuse: sim.fuse, ink: p.ink > 0 })
  }
  function openRound() {
    sim.round += 1
    sim.n = 0
    sim.fresh = false
    sim.from = openWord()
    if (sim.round === 1) sim.holder = rnd() < 0.5 ? 0 : 1
    else sim.holder = sim.loser
    for (const p of sim.players) Object.assign(p, { ink: 0, inkNext: false, debt: 0, combo: 0 })
    deal()
    go('intro')
    sim.emit('round', { n: sim.round, id: sim.holder })
  }

  const burn = (sec) => { sim.fuse = Math.max(0, sim.fuse - sec) }

  function pick(p, k) {
    const c = sim.card[k]
    if (p.stun > 0 || p.bad.includes(k)) return
    if (!c.ok) {
      p.bad.push(k)
      p.stun = RULES.stun
      p.combo = 0
      p.stats.wrong += 1
      burn(RULES.slip)
      sim.emit('wrong', { id: p.id, k, typo: !!c.typo })
      return
    }
    const used = sim.modeT
    const quick = used < sim.fuseMax * 0.4
    p.combo += 1
    p.stats.links += 1
    p.stats.best = Math.max(p.stats.best, p.combo)
    if (!p.stats.fast || used < p.stats.fast) p.stats.fast = used
    p.ink = 0
    gain(sim, p, RULES.gain + (quick ? RULES.quick : 0))
    seen.add(c.text)
    sim.from = c.word
    sim.n += 1
    sim.total += 1
    sim.fresh = false
    sim.emit('link', { id: p.id, k, text: c.text, quick, n: sim.n })
    deal()
    if (sim.fresh) sim.emit('fresh')
    sim.holder = 1 - p.id
    go('pass')
  }

  // 沒拿炸彈的人搶答，每一手只有一次機會
  function snipe(p, k) {
    if (p.sniped) return
    const { ok } = sim.card[k]
    p.sniped = ok ? 1 : -1
    if (ok) {
      p.stats.snipes += 1
      gain(sim, p, RULES.snipeGain)
      burn(RULES.snipe)
    } else {
      p.stats.missed += 1
      p.debt = RULES.snipe
    }
    sim.emit('snipe', { id: p.id, ok })
  }

  // 潑墨：遮住對手選項裡的字。對手正拿著炸彈就馬上生效，否則等他拿到時生效；自己被潑時放會彈回去
  function ink(p) {
    if (p.gauge < 100) { sim.emit('noSkill', { id: p.id }); return }
    const foe = sim.players[1 - p.id]
    const back = p.ink > 0
    p.gauge = 0
    p.ink = 0
    p.stats.inks += 1
    if (sim.holder === foe.id) foe.ink = RULES.ink
    else foe.inkNext = true
    sim.emit('ink', { id: p.id, back, now: sim.holder === foe.id })
  }
  // 第 k 個選項現在被遮住第幾個字；沒被潑墨時是 -1。開頭的字永遠看得到
  sim.blot = (k) => {
    const p = sim.players[sim.holder]
    return holding(sim) && p.ink > 0 ? 1 + ((Math.floor(p.ink / RULES.blot) + k) % 3) : -1
  }

  function boom() {
    const p = sim.players[sim.holder]
    p.hearts -= 1
    p.combo = 0
    p.ink = 0
    sim.loser = p.id
    sim.answer = sim.card.find((c) => c.ok).text
    go('boom')
    sim.emit('boom', { id: p.id, last: p.hearts <= 0, n: sim.n })
    sim.hitstop(p.hearts <= 0 ? 0.3 : 0.16)
  }

  sim.update = (inputs) => {
    sim.modeT += DT
    switch (sim.mode) {
      case 'wait': openRound(); break
      case 'intro':
        if (sim.modeT >= SHOW.intro + (sim.round === 1 ? 0.6 : 0)) give(sim.holder)
        break
      case 'pass':
        if (sim.modeT >= SHOW.pass) give(sim.holder)
        break
      case 'hold': {
        // 拿炸彈的人先算：同一瞬間兩人都按對時，算他接上了
        const me = sim.players[sim.holder]
        const foe = sim.players[1 - sim.holder]
        me.stun = Math.max(0, me.stun - DT)
        me.ink = Math.max(0, me.ink - DT)
        for (const p of [me, foe]) if (inputs[p.id].powerPress) ink(p)
        const at = (p) => DIRS.findIndex((d) => inputs[p.id][`${d}Press`])
        const a = at(me)
        const b = at(foe)
        if (a >= 0) pick(me, a)
        if (sim.mode !== 'hold') break
        if (b >= 0) snipe(foe, b)
        const before = Math.ceil(sim.fuse)
        sim.fuse -= DT
        if (sim.fuse <= 0) boom()
        else if (sim.fuse < 3 && Math.ceil(sim.fuse) !== before) sim.emit('hurry', { left: before - 1 })
        break
      }
      case 'boom':
        if (sim.players[sim.loser].hearts <= 0) { if (sim.modeT > 0.9) sim.finish(1 - sim.loser) } else if (sim.modeT > SHOW.boom) openRound()
        break
      default:
    }
  }
  return sim
}
