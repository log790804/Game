// 接歌對決的規則。點唱機放歌，唱到一半停下，兩人同時從四個選項裡一個字一個字接出下一句，先接完的人把歌聲轟向對手。
// 每三首有一首改成搶答歌名（唸謠和古詩詞則是看詩句猜題目）。血量歸零或唱完全部曲目就結束。
import { clamp, createCore, DT, gain } from '../../shared/arcade/core.js'
import { inPack, lineText } from './songs.js'

export const RULES = {
  hp: 100, rounds: 9,
  stun: 0.6, // 選錯字要停多久
  grace: 2.6, // 有人唱完後，另一個人還能補幾秒
  base: 11, perChar: 3, clean: 5, // 先接完的傷害：基本＋對手每少一個字＋自己一個都沒選錯
  half: 7, // 都沒接完時，領先的人造成的傷害
  name: 16, wrongName: 5, // 搶答歌名：答對打對手、答錯扣自己
  jam: 4, spin: 0.85, // 走音干擾：持續幾秒、每隔多久換一次位置
  nameTime: 13
}
export const DIRS = ['left', 'up', 'right', 'down']
const SHOW = { intro: 1.9, cut: 0.75, sing: 1.1, told: 2.4 }
export const stepOf = (song) => 15 / song.bpm

export const racing = (sim) => sim.mode === 'race'
export const naming = (sim) => sim.mode === 'name'

const shuffle = (list, rnd) => {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i -= 1) { const k = (rnd() * (i + 1)) | 0; [a[i], a[k]] = [a[k], a[i]] }
  return a
}

export function createSim({ seed = 1, solo = false, pack = 'all' } = {}) {
  const sim = createCore({ seed }, {
    solo, pack, mode: 'wait', modeT: 0, left: 0, n: 0, song: null, kind: 'line', from: 0, cut: 0, target: null, choices: [], names: [], first: -1, blow: null,
    tune: null, beatT: 0, beatN: 0,
    players: [0, 1].map((id) => ({
      id, hp: RULES.hp, gauge: 0, at: 0, bad: [], stun: 0, slips: 0, combo: 0, jam: 0, turn: 0, spinT: 0, done: -1, out: false,
      stats: { chars: 0, wrong: 0, wins: 0, clean: 0, names: 0, jams: 0, best: 0, fast: 0 }
    }))
  })
  const { rnd } = sim
  // 每首歌一場只出現一次；曲庫太小時再重新洗牌
  let deck = []
  const draw = () => {
    if (!deck.length) deck = shuffle(inPack(pack), rnd)
    // 全部混在一起時，避免連續兩首同一類
    const k = pack === 'all' && sim.song ? deck.findIndex((s) => s.pack !== sim.song.pack) : 0
    return deck.splice(Math.max(0, k), 1)[0]
  }
  const go = (mode, left = SHOW[mode] ?? 0) => { sim.mode = mode; sim.modeT = 0; sim.left = left }
  const last = () => sim.n >= RULES.rounds
  const power = () => (last() ? 2 : 1)

  // 能考的句子：前面至少有一句可以先放給人聽，而且和前一句不一樣
  function cuts(song) {
    const text = song.lines.map((l) => lineText(l))
    return song.lines.map((l, i) => i).filter((i) => i > 0 && song.lines[i].quiz && text[i] !== text[i - 1] && song.lines[i].units.length >= 3)
  }

  // 猜名稱時要放哪幾句。詩句裡常常就有名稱，要挑最長一段沒有洩漏答案的句子
  function hush(song) {
    const key = song.title.slice(0, 3)
    let best = [0, 0]
    let from = 0
    song.lines.forEach((l, i) => {
      if (song.own && lineText(l).includes(key)) from = i + 1
      else if (i + 1 - from > best[1] - best[0]) best = [from, i + 1]
    })
    return best
  }

  // 每個字的四個選項：正確答案加三個混淆的字，先從同一首歌找，再從同一類歌找
  function options(song, line) {
    const near = [...new Set(song.lines.flatMap((l) => l.units.map((u) => u.text)))]
    const far = [...new Set(inPack(song.pack).flatMap((s) => s.lines.flatMap((l) => l.units.map((u) => u.text))))]
    return line.units.map((u, i) => {
      const same = (t) => t.toLowerCase() === u.text.toLowerCase()
      const next = line.units[i + 1]?.text
      const list = []
      const add = (t) => { if (t && list.length < 3 && !same(t) && !list.some((x) => x.toLowerCase() === t.toLowerCase())) list.push(t) }
      if (rnd() < 0.5) add(next) // 常常把下一個字也放進來，搶太快就會按錯
      for (const t of shuffle(near, rnd).slice(0, 2)) add(t)
      for (const t of shuffle(far, rnd)) add(t)
      const all = shuffle([u.text, ...list], rnd)
      return { list: all, right: all.indexOf(u.text) }
    })
  }

  function nextSong() {
    sim.n += 1
    sim.song = draw()
    sim.kind = sim.n % 3 === 0 ? 'name' : 'line'
    sim.first = -1
    sim.blow = null
    for (const p of sim.players) Object.assign(p, { at: 0, bad: [], stun: 0, slips: 0, combo: 0, jam: 0, turn: 0, spinT: 0, done: -1, out: false })
    const { song } = sim
    if (sim.kind === 'line') {
      const list = cuts(song)
      sim.cut = list[(rnd() * list.length) | 0]
      sim.from = Math.max(0, sim.cut - 2)
      // 前兩句都很長時只放一句，不讓人等太久
      if (sim.cut - sim.from === 2 && (song.lines[sim.from].total + song.lines[sim.from + 1].total) * stepOf(song) > 8) sim.from += 1
      sim.target = song.lines[sim.cut]
      sim.choices = options(song, sim.target)
    } else {
      // 混淆的名稱優先挑同一類的，不夠再用同曲庫的其他首
      const rest = shuffle(inPack(song.pack).filter((s) => s !== song), rnd).sort((a, b) => (!!b.own === !!song.own) - (!!a.own === !!song.own))
      sim.names = shuffle([song.title, ...rest.slice(0, 3).map((s) => s.title)], rnd)
      const [from, to] = hush(song)
      sim.from = from
      sim.cut = Math.min(to, from + 4)
      sim.target = null
      sim.choices = [{ list: sim.names, right: sim.names.indexOf(song.title) }]
    }
    go('intro')
    sim.emit('song', { n: sim.n, kind: sim.kind, last: last() })
  }

  // 依序播出 from～to 句；每個音到時間就發出事件，暫停時自然跟著停
  function play(from, to) {
    const q = stepOf(sim.song)
    const list = []
    let at = 0
    for (let i = from; i < to; i += 1) {
      const line = sim.song.lines[i]
      line.units.forEach((u, k) => u.notes.forEach((n, j) => list.push({ t: (at + n.s) * q, len: n.len * q, midi: n.midi, line: i, unit: k, sub: j })))
      at += line.total
    }
    sim.tune = { list, i: 0, t: 0, end: at * q, line: from, unit: -1 }
    sim.beatN = 0
    sim.beatT = 0
  }
  function runTune() {
    const { tune } = sim
    if (!tune) return true
    tune.t += DT
    // 伴奏：每半拍一次
    const half = stepOf(sim.song) * 2
    if (tune.t < tune.end && tune.t >= sim.beatN * half) { sim.emit('beat', { n: sim.beatN, root: tune.list[Math.max(0, tune.i - 1)].midi }); sim.beatN += 1 }
    while (tune.i < tune.list.length && tune.list[tune.i].t <= tune.t) {
      const n = tune.list[tune.i]
      tune.i += 1
      tune.line = n.line
      tune.unit = n.unit
      sim.emit('note', { midi: n.midi, len: n.len, line: n.line, unit: n.unit, own: !!sim.song.own })
    }
    return tune.t >= tune.end
  }

  function hurt(id, dmg, why) {
    const p = sim.players[id]
    const n = Math.min(p.hp, Math.round(dmg))
    p.hp -= n
    gain(sim, p, n * 0.6)
    sim.emit('hit', { id, by: 1 - id, n, why, last: p.hp <= 0 })
    sim.hitstop(p.hp <= 0 ? 0.25 : 0.1)
  }

  // 畫面上第 k 格現在放的是哪個選項（被干擾時會輪轉）
  sim.slot = (p, k) => (k + p.turn) % 4
  sim.card = (p) => (racing(sim) ? sim.choices[p.at] : naming(sim) ? sim.choices[0] : null)
  const total = () => sim.target.units.length

  function pick(p, k) {
    const card = sim.card(p)
    const i = sim.slot(p, k)
    if (p.stun > 0 || p.out || p.done >= 0 || p.bad.includes(i)) return
    if (i !== card.right) {
      p.bad.push(i)
      p.slips += 1
      p.combo = 0
      p.stats.wrong += 1
      sim.emit('wrong', { id: p.id, k })
      if (naming(sim)) {
        p.out = true
        hurt(p.id, RULES.wrongName, 'self')
        if (!over() && sim.players.every((q) => q.out)) tell(-1)
      } else p.stun = RULES.stun
      return
    }
    if (naming(sim)) {
      p.stats.names += 1
      sim.emit('named', { id: p.id, k })
      gain(sim, p, 25)
      tell(p.id)
      return
    }
    const unit = sim.target.units[p.at]
    sim.emit('right', { id: p.id, k, at: p.at, midi: unit.notes[0].midi, notes: unit.notes.map((n) => n.midi), text: unit.text })
    p.at += 1
    p.bad = []
    p.combo += 1
    p.stats.chars += 1
    p.stats.best = Math.max(p.stats.best, p.combo)
    gain(sim, p, sim.song.pack === 'en' ? 6 : 5)
    if (p.at < total()) return
    p.done = sim.modeT
    if (!p.slips) p.stats.clean += 1
    if (sim.first < 0) {
      sim.first = p.id
      sim.left = Math.min(sim.left, RULES.grace)
      gain(sim, p, 15)
    }
    sim.emit('finish', { id: p.id, first: sim.first === p.id, clean: !p.slips, t: p.done })
  }

  function jam(p) {
    if (p.gauge < 100 || !(racing(sim) || naming(sim))) { if (racing(sim) || naming(sim)) sim.emit('noSkill', { id: p.id }); return }
    const foe = sim.players[1 - p.id]
    p.gauge = 0
    p.stats.jams += 1
    // 自己正被干擾時放，會把干擾彈回去
    const back = p.jam > 0
    p.jam = 0
    foe.jam = RULES.jam
    foe.spinT = 0
    sim.emit('jam', { id: p.id, back })
  }

  const over = () => sim.players.some((p) => p.hp <= 0)

  // 公布答案：搶答歌名由答對的人出手；接歌則先把完整的句子唱出來，唱完才出手
  function tell(winner) {
    sim.blow = winner < 0 ? null : { by: winner, dmg: RULES.name * power(), why: 'name' }
    go('sing')
    sim.emit('tell', { winner })
  }
  function settle() {
    const [a, b] = sim.players
    const by = sim.first >= 0 ? sim.first : a.at === b.at ? -1 : a.at > b.at ? 0 : 1
    if (by >= 0) {
      const w = sim.players[by]
      const lag = total() - sim.players[1 - by].at
      const dmg = sim.first < 0 ? RULES.half : RULES.base + lag * RULES.perChar + (w.slips ? 0 : RULES.clean)
      sim.blow = { by, dmg: Math.min(32, dmg) * power(), why: sim.first < 0 ? 'half' : w.slips ? 'line' : 'clean' }
      w.stats.wins += 1
      if (w.done >= 0 && (!w.stats.fast || w.done / total() < w.stats.fast)) w.stats.fast = w.done / total()
    }
    for (const p of sim.players) p.jam = 0
    play(sim.cut, sim.cut + 1)
    go('sing')
    sim.emit('settle', { winner: by })
  }

  sim.update = (inputs) => {
    sim.modeT += DT
    switch (sim.mode) {
      case 'wait': nextSong(); break
      case 'intro':
        if (sim.modeT < SHOW.intro + (sim.n === 1 ? 0.8 : 0)) break // 第一首等開場字幕退場
        play(sim.from, sim.cut)
        if (sim.kind === 'name') { go('name', RULES.nameTime); sim.emit('name') } else go('play')
        break
      case 'play':
        if (runTune()) { sim.tune = null; go('cut'); sim.emit('cut') }
        break
      case 'cut':
        if (sim.modeT < SHOW.cut) break
        go('race', clamp(4 + total() * 1.35, 9, 17))
        sim.beatN = 0
        sim.emit('race')
        break
      case 'name': case 'race': {
        const naming_ = naming(sim)
        if (naming_) runTune()
        else if (sim.modeT >= sim.beatN * 0.5) { sim.emit('pulse', { n: sim.beatN, hurry: sim.left < 4 }); sim.beatN += 1 }
        sim.left -= DT
        // 兩人同一格都按到時，輪流由不同的人先算，才不會總是玩家 1 佔便宜
        const order = sim.n % 2 ? sim.players : [...sim.players].reverse()
        for (const p of order) {
          const mode = sim.mode
          const inp = inputs[p.id]
          p.stun = Math.max(0, p.stun - DT)
          if (p.jam > 0) {
            p.jam -= DT
            p.spinT += DT
            if (p.spinT >= RULES.spin && p.done < 0 && !p.out) { p.spinT = 0; p.turn = (p.turn + 1) % 4; sim.emit('spin', { id: p.id }) }
          }
          if (inp.powerPress) jam(p)
          const k = DIRS.findIndex((d) => inp[`${d}Press`])
          if (k >= 0) pick(p, k)
          if (sim.mode !== mode || over()) break
        }
        if (over()) { end(); break }
        if (sim.mode === 'race' && (sim.left <= 0 || sim.players.every((p) => p.done >= 0))) settle()
        else if (sim.mode === 'name' && sim.left <= 0) tell(-1)
        break
      }
      case 'sing': {
        const done = sim.kind === 'name' ? sim.modeT > SHOW.sing : runTune()
        if (!done) break
        sim.tune = null
        go('told')
        if (sim.blow) hurt(1 - sim.blow.by, sim.blow.dmg, sim.blow.why)
        else sim.emit('draw')
        break
      }
      case 'told':
        if (over() ? sim.modeT > 0.3 : sim.modeT > SHOW.told) { if (over() || last()) end(); else nextSong() }
        break
      default:
    }
  }
  function end() {
    const [a, b] = sim.players
    sim.finish(a.hp === b.hp ? -1 : a.hp > b.hp ? 0 : 1)
  }
  return sim
}
