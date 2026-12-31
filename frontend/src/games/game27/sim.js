// 成語接龍炸彈的規則。拿著炸彈的人從四個成語裡選出「接得上、又沒有錯字」的那一個，接對就把炸彈丟給對手。
// 每丟一次引信就短一點，燒完時炸彈在誰手上，誰就少一顆心；接滿 7 個會變成大炸彈，一次炸掉兩顆。
// 互相施壓：接得夠快（神速）對手的引信會變短；沒拿炸彈的人可以搶答；能量滿了可以潑墨，或把手上的炸彈原題踢回去。
import { createCore, DT, gain } from '../../shared/arcade/core.js'
import { DEEP, misspell, usePack } from './words.js'

export const RULES = {
  hearts: 4,
  fuse: 9, round: 1, shrink: 0.94, floor: 1.4, // 第一手幾秒、每回合少幾秒、每丟一次剩幾成、最短幾秒
  open: 3, behind: 0.15, // 每回合第一手多幾秒；每落後一顆心引信長幾成
  slip: 1.2, stun: 0.5, // 接錯：引信燒掉幾秒、停頓幾秒
  snipe: 1.5, // 搶答：答對燒掉對手幾秒；答錯則是自己下一手少幾秒
  fast: 0.4, rush: 1.2, keep: 0.55, // 神速：用不到幾成時間、對手下一手少幾秒；被扣再多也留幾成
  big: 7, // 接滿幾個變成大炸彈
  kick: 2.5, // 踢回去：對手至少有幾秒可以接
  gain: 18, quick: 8, snipeGain: 14, // 能量：接對、神速再加、搶答成功
  hurt: 60, last: 1.5, // 被炸到補多少能量；剩最後一顆心時能量幾倍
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
    from: null, need: '', card: null, fuse: 9, fuseMax: 1, fresh: false, answer: '', loser: -1, big: false, kicked: 0,
    players: [0, 1].map((id) => ({
      id, hearts: RULES.hearts, gauge: 0, bad: [], stun: 0, ink: 0, debt: 0, sniped: 0, combo: 0,
      stats: { links: 0, wrong: 0, snipes: 0, missed: 0, inks: 0, kicks: 0, quicks: 0, best: 0, fast: 0 }
    }))
  })
  const { rnd } = sim
  const seen = new Set()
  const one = (list) => list[(rnd() * list.length) | 0]
  const charge = (p, n) => gain(sim, p, n * (p.hearts === 1 ? RULES.last : 1))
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
    return k < 2 ? 0 : k < 4 ? 1 : k < 8 ? 2 : 3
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

  // id 下一手的引信有幾秒
  const behind = (id) => Math.max(0, sim.players[1 - id].hearts - sim.players[id].hearts)
  sim.fuseFor = (id) => fuseAt(sim.round, sim.n) * (1 + behind(id) * RULES.behind) + (sim.n ? 0 : RULES.open)
  // 輪到 id 拿炸彈
  function give(id) {
    const p = sim.players[id]
    sim.holder = id
    sim.fuseMax = sim.kicked || sim.fuseFor(id)
    // 踢回來的炸彈本來就很短，欠的時間留到下一手
    sim.fuse = sim.kicked ? sim.fuseMax : Math.max(sim.fuseMax * RULES.keep, sim.fuseMax - p.debt)
    if (!sim.kicked) p.debt = 0
    p.ink = 0
    for (const q of sim.players) Object.assign(q, { bad: [], stun: 0, sniped: 0 })
    go('hold')
    sim.emit('hold', { id, fuse: sim.fuse, cut: sim.fuseMax - sim.fuse > 0.05, aid: !sim.kicked && behind(id) > 0 })
  }
  function openRound() {
    sim.round += 1
    sim.n = 0
    sim.fresh = false
    sim.big = false
    sim.kicked = 0
    sim.from = openWord()
    if (sim.round === 1) sim.holder = rnd() < 0.5 ? 0 : 1
    else sim.holder = 1 - sim.loser // 上回合贏的人先接，給落後的人喘口氣
    for (const p of sim.players) Object.assign(p, { ink: 0, debt: 0, combo: 0 })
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
    const quick = used < sim.fuseMax * RULES.fast
    p.combo += 1
    p.stats.links += 1
    p.stats.best = Math.max(p.stats.best, p.combo)
    if (!p.stats.fast || used < p.stats.fast) p.stats.fast = used
    p.ink = 0
    charge(p, RULES.gain + (quick ? RULES.quick : 0))
    if (quick) { p.stats.quicks += 1; sim.players[1 - p.id].debt += RULES.rush }
    seen.add(c.text)
    sim.from = c.word
    sim.n += 1
    sim.total += 1
    sim.fresh = false
    sim.kicked = 0
    sim.emit('link', { id: p.id, k, text: c.text, quick, n: sim.n })
    if (!sim.big && sim.n >= RULES.big) { sim.big = true; sim.emit('big') }
    deal()
    if (sim.fresh) sim.emit('fresh')
    sim.holder = 1 - p.id
    go('pass')
  }

  // 沒拿炸彈的人搶答，每一手只有一次機會
  function snipe(p, k) {
    if (p.sniped || sim.kicked) return // 踢回去的題目自己已經看過，不能再搶
    const { ok } = sim.card[k]
    p.sniped = ok ? 1 : -1
    if (ok) {
      p.stats.snipes += 1
      charge(p, RULES.snipeGain)
      burn(RULES.snipe)
    } else {
      p.stats.missed += 1
      p.debt += RULES.snipe
    }
    sim.emit('snipe', { id: p.id, ok })
  }

  // 絕招只有一條能量，看炸彈在哪決定用途：在對手手上是潑墨（遮住選項的字），在自己手上是踢回去（同一題、剩下的引信給對手）
  function power(p) {
    if (p.gauge < 100) { sim.emit('noSkill', { id: p.id }); return }
    p.gauge = 0
    if (sim.holder !== p.id) {
      p.stats.inks += 1
      sim.players[1 - p.id].ink = RULES.ink
      sim.emit('ink', { id: p.id })
      return
    }
    p.stats.kicks += 1
    p.ink = 0
    sim.emit('kick', { id: p.id, late: sim.fuse < 1.5 })
    sim.kicked = Math.max(RULES.kick, sim.fuse)
    sim.holder = 1 - p.id
    go('pass')
  }
  // 第 k 個選項現在被遮住第幾個字；沒被潑墨時是 -1。開頭的字永遠看得到
  sim.blot = (k) => {
    const p = sim.players[sim.holder]
    return holding(sim) && p.ink > 0 ? 1 + ((Math.floor(p.ink / RULES.blot) + k) % 3) : -1
  }

  function boom() {
    const p = sim.players[sim.holder]
    p.hearts = Math.max(0, p.hearts - (sim.big ? 2 : 1))
    if (p.hearts) gain(sim, p, RULES.hurt)
    p.combo = 0
    p.ink = 0
    sim.loser = p.id
    sim.answer = sim.card.find((c) => c.ok).text
    go('boom')
    sim.emit('boom', { id: p.id, last: p.hearts <= 0, n: sim.n, big: sim.big })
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
        for (const p of [me, foe]) if (inputs[p.id].powerPress && sim.mode === 'hold') power(p)
        const at = (p) => DIRS.findIndex((d) => inputs[p.id][`${d}Press`])
        const a = at(me)
        const b = at(foe)
        if (sim.mode === 'hold' && a >= 0) pick(me, a)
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
