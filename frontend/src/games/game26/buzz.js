// 流行歌搶答的規則：影片唱到一半停下，兩人搶著按，搶到的人開口唱下一句，再放原唱，由對手判定對不對。
// 影片由外面的播放器控制：want 是希望播放器做的事，media 是播放器回報的狀態，規則本身不碰 YouTube。
import { createCore, DT } from '../../shared/arcade/core.js'

// 結算時越少越好的項目，回傳哪一方比較好；一樣就都不標
export const lower = (x, y) => (x === y ? -1 : x < y ? 0 : 1)

export const BUZZ = {
  hp: 100, rounds: 8,
  play: 12, // 停下來之前放幾秒
  answer: 8, // 停下後幾秒內要搶
  sing: 12, check: 9, // 搶到後最多唱幾秒、對答案放幾秒
  judge: 20,
  right: 20, quick: 8, wrong: 10, // 唱對打對手（越快搶到越痛）、唱錯扣自己
  wait: 20, load: 35, ad: 150, fails: 3, // 載入最多等幾秒；正在播廣告時等久一點
  back: 7 // 有固定停點的歌沒人搶時，倒回幾秒再聽一次
}
const START = [45, 95] // 玩家自己加的歌沒有固定停點，隨機從這幾秒之間開始放
const ANY = ['left', 'up', 'right', 'down', 'power']
const pressed = (inp) => ANY.some((k) => inp[`${k}Press`])

export function createBuzzSim({ seed = 1, solo = false, songs = [] } = {}) {
  const sim = createCore({ seed }, {
    buzz: true, solo, mode: 'wait', modeT: 0, left: 0, n: 0, song: null, by: -1, verdict: null, again: false, rounds: Math.min(BUZZ.rounds, songs.length),
    want: { seq: 0, id: '', at: 0, play: false }, media: { seq: 0, playing: false, t: 0, failed: false, ad: false }, stopAt: 0, fails: 0, tune: null,
    players: [0, 1].map((id) => ({ id, hp: BUZZ.hp, gauge: 0, jam: 0, stun: 0, done: -1, out: false, at: 0, bad: [], stats: { buzz: 0, right: 0, wrong: 0, fast: 0 } }))
  })
  const { rnd } = sim
  const deck = [...songs]
  for (let i = deck.length - 1; i > 0; i -= 1) { const k = (rnd() * (i + 1)) | 0; [deck[i], deck[k]] = [deck[k], deck[i]] }
  const go = (mode, left = 0) => { sim.mode = mode; sim.modeT = 0; sim.left = left }
  const cue = (at) => { sim.want = { seq: sim.want.seq + 1, id: sim.song.id, at, play: true } }
  const hold = () => { sim.want.play = false }
  const over = () => sim.players.some((p) => p.hp <= 0)
  // 播放器真的播到指定位置之後才算，廣告和緩衝不會吃掉時間
  const heard = (t) => sim.media.seq === sim.want.seq && sim.media.t >= t
  // 單人時玩家自己判定；電腦唱的那次由程式決定
  sim.judge = () => (solo ? 0 : 1 - sim.by)
  sim.auto = () => solo && sim.by === 1
  sim.card = () => null

  function end() {
    hold()
    const [a, b] = sim.players
    sim.finish(a.hp === b.hp ? -1 : a.hp > b.hp ? 0 : 1)
  }
  function next() {
    if (!deck.length) { end(); return }
    sim.n += 1
    sim.song = deck.pop()
    Object.assign(sim, { by: -1, verdict: null, again: false })
    const at = sim.song.stop ? Math.max(0, sim.song.stop - BUZZ.play) : START[0] + rnd() * (START[1] - START[0])
    sim.stopAt = sim.song.stop || at + BUZZ.play
    cue(at)
    go('load')
    sim.emit('song', { n: sim.n, last: sim.n >= sim.rounds })
  }
  function skip() {
    hold()
    sim.n -= 1
    sim.fails += 1
    if (sim.fails >= BUZZ.fails) { sim.emit('offline'); end(); return }
    sim.emit('skip')
    next()
  }
  function decide(ok) {
    const { by } = sim
    const me = sim.players[by]
    hold()
    sim.verdict = ok
    const id = ok ? 1 - by : by
    const p = sim.players[id]
    const n = Math.min(p.hp, Math.round((ok ? BUZZ.right + BUZZ.quick * sim.speed : BUZZ.wrong) * (sim.n >= sim.rounds ? 2 : 1)))
    me.stats[ok ? 'right' : 'wrong'] += 1
    p.hp -= n
    go('told')
    sim.emit('verdict', { id: by, ok })
    sim.emit('hit', { id, by: 1 - id, n, why: ok ? 'line' : 'self', last: p.hp <= 0 })
    sim.hitstop(0.12)
  }

  sim.update = (inputs) => {
    sim.modeT += DT
    const { mode } = sim
    if (mode === 'wait') next()
    else if (mode === 'load') {
      if (sim.media.failed && sim.media.seq === sim.want.seq) skip()
      else if (sim.media.playing && heard(sim.want.at - 1)) { sim.fails = 0; go('listen'); sim.emit('listen') }
      else if (sim.modeT > (sim.media.ad ? BUZZ.ad : BUZZ.load)) skip()
    } else if (mode === 'listen') {
      if (heard(sim.stopAt)) { hold(); go('buzz', BUZZ.answer); sim.emit('stop') }
      else if (sim.modeT > BUZZ.wait * 3) skip()
    } else if (mode === 'buzz') {
      sim.left -= DT
      const both = sim.players.filter((p) => pressed(inputs[p.id]))
      if (both.length) {
        const p = both.length > 1 ? both[(rnd() * 2) | 0] : both[0] // 真的同時按到就隨機
        const t = sim.modeT
        sim.by = p.id
        sim.speed = Math.max(0, 1 - t / BUZZ.answer)
        p.stats.buzz += 1
        p.stats.fast = p.stats.fast ? Math.min(p.stats.fast, t) : t
        sim.roll = rnd() < 0.6
        go('sing', BUZZ.sing)
        sim.emit('buzz', { id: p.id, t })
      } else if (sim.left <= 0) {
        // 沒人搶就再聽一次；隨機停的歌可能停在間奏，改成往下多放一段。第二次還是沒人搶就算過
        if (!sim.again) {
          sim.again = true
          if (sim.song.stop) cue(sim.stopAt - BUZZ.back)
          else { sim.want.play = true; sim.stopAt += BUZZ.play }
          go('listen')
          sim.emit('again')
        } else { go('told'); sim.emit('draw') }
      }
    } else if (mode === 'sing') {
      sim.left -= DT
      const ready = sim.auto() ? sim.modeT > 3 : sim.modeT > 0.8 && pressed(inputs[sim.by])
      if (ready || sim.left <= 0) { cue(sim.stopAt - 1); go('check'); sim.emit('check') }
    } else if (mode === 'check') {
      const ended = heard(sim.stopAt + BUZZ.check) || (sim.media.failed && sim.modeT > 2)
      if (ended) hold()
      if (sim.auto()) { if (ended || sim.modeT > BUZZ.wait) decide(sim.roll); return }
      const inp = inputs[sim.judge()]
      if (sim.modeT > 1 && (inp.leftPress || inp.rightPress)) decide(!!inp.rightPress)
      else if (sim.modeT > BUZZ.check + BUZZ.judge) { hold(); go('told'); sim.emit('draw') }
    } else if (mode === 'told' && sim.modeT > 2.4) {
      if (over() || sim.n >= sim.rounds) end()
      else next()
    }
  }
  return sim
}
