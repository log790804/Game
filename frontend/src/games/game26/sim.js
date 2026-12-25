// 接歌對決的規則：流行歌唱到一半停下，同時跳出四個選項，先選對下一句的人攻擊對手；選錯扣自己，而且這題不能再選。
// 聽歌的時候可以按上「加碼」（選對傷害加倍，沒選對多扣自己），能量滿了可以按下「干擾」（對手晚幾秒才能選）。
// 影片由外面的播放器控制：want 是希望播放器做的事，media 是播放器回報的狀態，規則本身不碰 YouTube。
import { createCore, DT } from '../../shared/arcade/core.js'
import { POP } from './pop.js'

export const DIRS = ['left', 'up', 'right', 'down']
export const RULES = {
  hp: 100, rounds: 10,
  play: 10, // 停下來之前放幾秒
  answer: 10, // 停下後有幾秒可以選
  calm: 0.3, // 選項剛出現時先不收按鍵，免得誤按
  right: 9, quick: 4, wrong: 8, // 選對打對手（越快越痛）、選錯扣自己
  stake: 10, // 加碼後沒選對，另外扣自己
  lock: 2.5, win: 35, hurt: 100, // 被干擾後幾秒不能選；選對、挨打各得多少能量，滿 100 可以干擾一次
  replay: 4.5, // 公布答案時，原唱放到下一句的第幾秒
  load: 35, ad: 150, stall: 60, // 載入最多等幾秒；正在播廣告時等久一點
  rest: 1.5, fails: 6 // YouTube 說放不出來時多半是暫時的，先等一下再換下一首；連續幾次就結束（等到逾時的算兩次）
}

// 結算時越少越好的項目，回傳哪一方比較好；一樣就都不標
export const lower = (x, y) => (x === y ? -1 : x < y ? 0 : 1)

const shuffle = (list, rnd) => {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i -= 1) { const k = (rnd() * (i + 1)) | 0; [a[i], a[k]] = [a[k], a[i]] }
  return a
}

// 四個選項打散，並標出是問開頭還是句尾
export function choices(ask, rnd) {
  const all = shuffle([ask.answer, ...ask.wrong], rnd)
  return { list: all.map((t) => (t.startsWith('…') ? t : `${t}…`)), right: all.indexOf(ask.answer), tail: ask.answer.startsWith('…') }
}

// tube：影片由真的播放器放。沒有播放器時（選單的示範畫面、測試）規則自己計時
// played：這台裝置放過的題目，越後面越新。先出沒放過的歌，都放過就從最久以前的開始
export function createSim({ seed = 1, solo = false, tube = false, played = [] } = {}) {
  const sim = createCore({ seed }, {
    tube, solo, mode: 'wait', modeT: 0, left: 0, n: 0, rounds: RULES.rounds, song: null, ask: null, card: null, best: -1, fails: 0,
    want: { seq: 0, id: '', at: 0, play: false }, media: { seq: 0, playing: false, t: 0, failed: false, ad: false },
    players: [0, 1].map((id) => ({ id, hp: RULES.hp, bad: -1, charge: 0, bet: false, jam: false, stats: { right: 0, wrong: 0, fast: 0, bets: 0, hits: 0, jams: 0 } }))
  })
  const { rnd } = sim
  const age = (key) => played.lastIndexOf(key)
  const keyOf = (song, ask) => `${song.id}@${ask.stop}`
  const oldest = (list, at) => shuffle(list, rnd).sort((a, b) => at(a) - at(b))[0]
  const last = (song) => Math.max(...song.asks.map((a) => age(keyOf(song, a))))
  // 從後面拿，所以最近放過的排在前面
  const deck = shuffle(POP, rnd).sort((a, b) => last(b) - last(a))
  const go = (mode, left = 0) => { sim.mode = mode; sim.modeT = 0; sim.left = left }
  const cue = (at) => { sim.want = { seq: sim.want.seq + 1, id: sim.song.id, at, play: true } }
  const hold = () => { sim.want.play = false }
  const over = () => sim.players.some((p) => p.hp <= 0)
  // 播放器真的播到指定位置之後才算，廣告和緩衝不會吃掉時間
  const heard = (t) => sim.media.seq === sim.want.seq && sim.media.t >= t
  const locked = (p) => sim.players[1 - p.id].jam && sim.modeT < RULES.calm + RULES.lock
  sim.locked = (id) => sim.mode === 'pick' && locked(sim.players[id])
  const broken = () => sim.media.failed && sim.media.seq === sim.want.seq

  function end() {
    hold()
    const [a, b] = sim.players
    sim.finish(a.hp === b.hp ? -1 : a.hp > b.hp ? 0 : 1)
  }
  function next() {
    if (!deck.length) { end(); return }
    sim.n += 1
    sim.song = deck.pop()
    sim.ask = oldest(sim.song.asks, (a) => age(keyOf(sim.song, a)))
    sim.card = null
    sim.best = -1
    for (const p of sim.players) { p.bad = -1; p.bet = false; p.jam = false }
    cue(sim.ask.stop - RULES.play)
    go('load')
    sim.emit('song', { n: sim.n, last: sim.n >= sim.rounds })
  }
  function skip(cost = 1) {
    hold()
    for (const p of sim.players) if (p.jam) p.charge = 100 // 歌放不出來，用掉的能量還回去
    sim.n -= 1
    sim.fails += cost
    if (sim.fails >= RULES.fails) { sim.emit('offline'); end(); return }
    sim.emit('skip')
    next()
  }
  function hurt(id, dmg, why) {
    const p = sim.players[id]
    const n = Math.min(p.hp, Math.round(dmg * (sim.n >= sim.rounds ? 2 : 1)))
    p.hp -= n
    sim.emit('hit', { id, by: 1 - id, n, why, last: p.hp <= 0 })
    sim.hitstop(0.12)
  }
  // 公布答案，並從停下的地方接著放原唱
  function tell(best) {
    sim.best = best
    // 加碼卻沒有選對：選錯的當下已經扣過了，被搶先的和傷害一起扣，這裡只剩沒人選對的
    if (best < 0) for (const p of sim.players) if (p.bet && p.bad < 0) hurt(p.id, RULES.stake, 'self')
    cue(sim.ask.stop - 0.8)
    go('told')
    if (best < 0) sim.emit('draw')
  }
  function pick(p, k) {
    if (p.bad >= 0) return
    if (k !== sim.card.right) {
      p.bad = k
      p.stats.wrong += 1
      sim.emit('wrong', { id: p.id, k })
      hurt(p.id, RULES.wrong + (p.bet ? RULES.stake : 0), 'self')
      if (over() || sim.players.every((q) => q.bad >= 0)) tell(-1)
      return
    }
    const t = sim.modeT
    p.stats.right += 1
    p.stats.fast = p.stats.fast ? Math.min(p.stats.fast, t) : t
    sim.emit('right', { id: p.id, k, t })
    const foe = sim.players[1 - p.id]
    if (p.bet) p.stats.hits += 1
    p.charge = Math.min(100, p.charge + RULES.win)
    foe.charge = Math.min(100, foe.charge + RULES.hurt)
    const base = RULES.right + RULES.quick * Math.max(0, 1 - t / RULES.answer)
    hurt(foe.id, base * (p.bet ? 2 : 1) + (foe.bet && foe.bad < 0 ? RULES.stake : 0), 'line')
    tell(p.id)
  }

  // 聽歌時的兩個動作，每首各一次，按了不能收回
  function plan(p, input) {
    if (input.upPress && !p.bet) { p.bet = true; p.stats.bets += 1; sim.emit('bet', { id: p.id }) }
    if (input.downPress && !p.jam) {
      if (p.charge < 100) { sim.emit('empty', { id: p.id }); return }
      p.jam = true
      p.charge = 0
      p.stats.jams += 1
      sim.emit('jam', { id: p.id })
    }
  }

  sim.update = (inputs) => {
    sim.modeT += DT
    if (!tube) {
      const { want, media } = sim
      if (media.seq !== want.seq) sim.media = { seq: want.seq, playing: false, t: want.at, failed: false, ad: false }
      sim.media.playing = want.play
      if (want.play) sim.media.t += DT
    }
    const { mode } = sim
    if (mode === 'wait') next()
    else if (mode === 'load') {
      if (broken()) { if (sim.modeT > RULES.rest) skip() } else if (sim.media.playing && heard(sim.want.at - 1)) { sim.fails = 0; go('listen'); sim.emit('listen') }
      else if (sim.modeT > (sim.media.ad ? RULES.ad : RULES.load)) skip(2)
    } else if (mode === 'listen') {
      for (const p of sim.players) plan(p, inputs[p.id])
      if (heard(sim.ask.stop)) { hold(); sim.card = choices(sim.ask, rnd); go('pick', RULES.answer); sim.emit('stop', { key: keyOf(sim.song, sim.ask) }) }
      else if (broken() || sim.modeT > RULES.stall) skip()
    } else if (mode === 'pick') {
      sim.left -= DT
      if (sim.modeT < RULES.calm) return
      // 真的同時按到時，輪流由不同的人先算，才不會總是同一邊佔便宜
      for (const p of sim.n % 2 ? sim.players : [...sim.players].reverse()) {
        const k = DIRS.findIndex((d) => inputs[p.id][`${d}Press`])
        if (k >= 0 && sim.mode === 'pick' && !locked(p)) pick(p, k)
      }
      if (sim.mode === 'pick' && sim.left <= 0) tell(-1)
    } else if (mode === 'told') {
      const done = heard(sim.ask.stop + RULES.replay) || broken()
      if (done) hold()
      if (over() ? sim.modeT > 1.2 : sim.modeT > 2.4 && (done || sim.modeT > 9)) { if (over() || sim.n >= sim.rounds) end(); else next() }
    }
  }
  return sim
}
