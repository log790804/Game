// 接歌對決的規則：流行歌唱到一半停下，同時跳出四個選項，先選對下一句的人攻擊對手；選錯扣自己，而且這題不能再選。
// 影片由外面的播放器控制：want 是希望播放器做的事，media 是播放器回報的狀態，規則本身不碰 YouTube。
import { createCore, DT } from '../../shared/arcade/core.js'
import { POP } from './pop.js'

export const DIRS = ['left', 'up', 'right', 'down']
export const RULES = {
  hp: 100, rounds: 10,
  play: 12, // 停下來之前放幾秒
  answer: 10, // 停下後有幾秒可以選
  calm: 0.3, // 選項剛出現時先不收按鍵，免得誤按
  right: 16, quick: 8, wrong: 8, // 選對打對手（越快越痛）、選錯扣自己
  replay: 4.5, // 公布答案時，原唱放到下一句的第幾秒
  load: 35, ad: 150, stall: 60, fails: 3 // 載入最多等幾秒；正在播廣告時等久一點；連續幾首放不出來就結束
}

// 結算時越少越好的項目，回傳哪一方比較好；一樣就都不標
export const lower = (x, y) => (x === y ? -1 : x < y ? 0 : 1)

const shuffle = (list, rnd) => {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i -= 1) { const k = (rnd() * (i + 1)) | 0; [a[i], a[k]] = [a[k], a[i]] }
  return a
}

// 四個選項：正確答案，加上同一首歌的其他句和別首歌的句子。開頭互相包含的不放在一起，才不會有兩個都對
export function choices(song, ask, rnd, songs = POP) {
  const others = (list) => shuffle(list.flatMap((s) => s.asks).filter((a) => a !== ask && !a.wrong.length).map((a) => a.answer), rnd)
  const pool = ask.wrong.length ? ask.wrong : [...others([song]).slice(0, 1), ...others(songs.filter((s) => s !== song))]
  const list = [ask.answer]
  for (const t of pool) if (list.length < 4 && !list.some((x) => x.startsWith(t) || t.startsWith(x))) list.push(t)
  const all = shuffle(list, rnd)
  return { list: all.map((t) => (t.startsWith('…') ? t : `${t}…`)), right: all.indexOf(ask.answer), tail: ask.wrong.length > 0 }
}

// tube：影片由真的播放器放。沒有播放器時（選單的示範畫面、測試）規則自己計時
export function createSim({ seed = 1, solo = false, tube = false } = {}) {
  const sim = createCore({ seed }, {
    tube, solo, mode: 'wait', modeT: 0, left: 0, n: 0, rounds: RULES.rounds, song: null, ask: null, card: null, best: -1, fails: 0,
    want: { seq: 0, id: '', at: 0, play: false }, media: { seq: 0, playing: false, t: 0, failed: false, ad: false },
    players: [0, 1].map((id) => ({ id, hp: RULES.hp, bad: -1, stats: { right: 0, wrong: 0, fast: 0 } }))
  })
  const { rnd } = sim
  const deck = shuffle(POP, rnd)
  const go = (mode, left = 0) => { sim.mode = mode; sim.modeT = 0; sim.left = left }
  const cue = (at) => { sim.want = { seq: sim.want.seq + 1, id: sim.song.id, at, play: true } }
  const hold = () => { sim.want.play = false }
  const over = () => sim.players.some((p) => p.hp <= 0)
  // 播放器真的播到指定位置之後才算，廣告和緩衝不會吃掉時間
  const heard = (t) => sim.media.seq === sim.want.seq && sim.media.t >= t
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
    sim.ask = sim.song.asks[(rnd() * sim.song.asks.length) | 0]
    sim.card = null
    sim.best = -1
    for (const p of sim.players) p.bad = -1
    cue(sim.ask.stop - RULES.play)
    go('load')
    sim.emit('song', { n: sim.n, last: sim.n >= sim.rounds })
  }
  function skip() {
    hold()
    sim.n -= 1
    sim.fails += 1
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
      hurt(p.id, RULES.wrong, 'self')
      if (over() || sim.players.every((q) => q.bad >= 0)) tell(-1)
      return
    }
    const t = sim.modeT
    p.stats.right += 1
    p.stats.fast = p.stats.fast ? Math.min(p.stats.fast, t) : t
    sim.emit('right', { id: p.id, k, t })
    hurt(1 - p.id, RULES.right + RULES.quick * Math.max(0, 1 - t / RULES.answer), 'line')
    tell(p.id)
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
      if (broken()) skip()
      else if (sim.media.playing && heard(sim.want.at - 1)) { sim.fails = 0; go('listen'); sim.emit('listen') }
      else if (sim.modeT > (sim.media.ad ? RULES.ad : RULES.load)) skip()
    } else if (mode === 'listen') {
      if (heard(sim.ask.stop)) { hold(); sim.card = choices(sim.song, sim.ask, rnd); go('pick', RULES.answer); sim.emit('stop') }
      else if (broken() || sim.modeT > RULES.stall) skip()
    } else if (mode === 'pick') {
      sim.left -= DT
      if (sim.modeT < RULES.calm) return
      // 真的同時按到時，輪流由不同的人先算，才不會總是同一邊佔便宜
      for (const p of sim.n % 2 ? sim.players : [...sim.players].reverse()) {
        const k = DIRS.findIndex((d) => inputs[p.id][`${d}Press`])
        if (k >= 0 && sim.mode === 'pick') pick(p, k)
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
