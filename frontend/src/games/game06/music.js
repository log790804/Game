// 配樂：以模擬的樂曲時間為準往前排程，暫停、卡頓後聲音與音符仍然對齊。
// 伴奏準時奏完整首旋律；玩家的敲擊只負責鼓聲，而且在按下的瞬間就響，不等下一個畫面。
import { chordAt } from './chart.js'
import { holds, RATE, renderDrums, renderRoom, renderTone, rootOf } from './sampler.js'

const AHEAD = 0.14
// 各樂器的響度校正
const LOUD = { piano: 0.95, bell: 0.75, harpsi: 1.7, harp: 1.5, koto: 1.6, strings: 0.85, pad: 0.8, brass: 0.75, flute: 0.62, guitar: 0.5, chip: 0.36, synth: 0.7, bass: 0.62 }

// 鼓的節奏型：數字是力度，每格一個十六分音符
export const GROOVES = {
  light: { kick: '8.......6.......', rim: '....5.......5...', shaker: '3.2.4.2.3.2.4.2.' },
  baroque: { kick: '8.....4.7.......', snare: '....4.......4..2', shaker: '..4...4...4...4.' },
  march: { kick: '9...6...8...6...', snare: '..3.6.33..3.6.33', hat: '4.3.4.3.4.3.4.3.' },
  turk: { kick: '9...6...8...6...', jingle: '6...4...6...4.4.', snare: '....5..3....5.33' },
  polka: { kick: '9...8...9...8...', snare: '..6...6...6...6.', hat: '4.4.4.4.4.4.4.4.' },
  gallop: { kick: '9..49..49..49..4', snare: '....8.......8...', hat: '5.335.335.335.33' },
  rock: { kick: '9.....6.9.7.....', snare: '....9.......9...', hat: '6.4.6.4.6.4.6.4.' },
  dance: { kick: '9...9...9...9...', clap: '....7.......7...', open: '..5...5...5...5.', hat: '3..33..33..33..3' },
  rush: { kick: '9.........9.....', snare: '....9..2.2..9...', hat: '5.4.5.4.5.4.5.4.', shaker: '.2.2.2.2.2.2.2.2' },
  chip: { kick: '9...6...9...6...', snare: '....7.......7.3.', hat: '..4...4...4...4.' },
  sleigh: { jingle: '6.4.6.4.6.4.6.4.', kick: '8.......8.......', snare: '....4.......4...' },
  swing: { kick: '7...5...7...5...', hat: '5...4..35...4..3', snare: '....5.......5..2' },
  rag: { kick: '6.......6.......', rim: '....4.......4...', shaker: '3...3...3...3.2.' },
  lofi: { kick: '8.....5.7.......', snare: '....6.......6...', hat: '4.2.4.2.4.2.4.22' },
  half: { kick: '9.......5.....5.', snare: '........8.......', hat: '4...3...4...3...' },
  taiko: { boom: '9.......6...5...', tom: '....5.5...5...55', rim: '..3...3...3...3.' },
  waltz: { kick: '8...........', hat: '....5...5...', rim: '....3...3...' },
  dance3: { kick: '9...7...7...', clap: '....6...6...', open: '..4...4...4.' },
  folk3: { kick: '8.....5.....', rim: '....4..3..4.', shaker: '4.3.3.4.3.3.' },
  soft3: { kick: '6...........', shaker: '3...2...2...', jingle: '3...........' }
}
const BASS = {
  gallop: [0, 3, 4, 6, 8, 11, 12, 14], offbeat: [2, 6, 10, 14, 15], walk: [0, 4, 8, 12], root: [0, 8], oom: [0, 8], drive: [0, 2, 4, 6, 8, 10, 12, 14], waltz: [0], folk: [0, 6]
}

export function createMusic() {
  let ac = null
  let out, music, drums, hits, room, kit
  let song = null
  let next = 0 // 下一個要排程的十六分音符
  let offset = null // 音訊時鐘與樂曲時間的差
  let on = false
  let chart = null
  let todo = []
  const tones = new Map()

  function buffer(chans, rate = RATE) {
    const b = ac.createBuffer(chans.length, chans[0].length, rate)
    chans.forEach((c, i) => b.getChannelData(i).set(c))
    return b
  }
  function open() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext
      if (!AC) return
      ac = new AC({ latencyHint: 'interactive' })
      const bus = (to, v) => { const g = ac.createGain(); g.gain.value = v; g.connect(to); return g }
      // 總輸出：切掉聽不到的超低頻、輕度壓縮，最後用柔和飽和保證不破音
      const soft = ac.createWaveShaper()
      soft.curve = Float32Array.from({ length: 2049 }, (_, i) => { const x = i / 1024 - 1; const a = Math.abs(x); return Math.sign(x) * (a < 0.6 ? a : 0.6 + 0.36 * Math.tanh((a - 0.6) / 0.36)) })
      soft.connect(ac.destination)
      const comp = ac.createDynamicsCompressor()
      comp.threshold.value = -15
      comp.ratio.value = 3
      comp.attack.value = 0.006
      comp.release.value = 0.16
      comp.connect(soft)
      const low = ac.createBiquadFilter()
      low.type = 'highpass'
      low.frequency.value = 32
      low.connect(comp)
      out = bus(low, 0)
      music = bus(out, 0.8)
      drums = bus(out, 0.62)
      hits = bus(out, 0.8)
      const hall = ac.createConvolver()
      hall.buffer = buffer(renderRoom(ac.sampleRate), ac.sampleRate)
      hall.connect(out)
      room = bus(hall, 1)
      kit = Object.fromEntries(Object.entries(renderDrums()).map(([k, v]) => [k, buffer([v])]))
    }
    ac.resume()
  }

  // 樂器音需要時才合成；選歌時先在每個畫面的空檔準備好，開打後不會卡頓
  function tone(name, root) {
    const key = `${name}|${root}`
    let b = tones.get(key)
    if (!b) {
      if (tones.size > 150) tones.clear()
      b = buffer(renderTone(name, root))
      tones.set(key, b)
    }
    return b
  }
  function prepare() {
    const { song: tune, harmony } = chart
    const want = new Set()
    const add = (name, midi) => want.add(`${name}|${rootOf(midi)}`)
    for (const n of chart.tune.values()) { add(tune.lead, n.midi); if (tune.top) add(tune.top, n.midi) }
    for (const { root, minor } of harmony.flat()) {
      add('bass', root - 24)
      add('bass', root - 17)
      for (const [, name, up] of tune.comp) for (const k of [0, minor ? 3 : 4, 7, 12]) add(name, root + up + k)
    }
    todo = [...want].filter((k) => !tones.has(k))
  }

  function strike(to, name, at, v, { pan = 0, rate = 1, wet = 0 } = {}) {
    const s = ac.createBufferSource()
    s.buffer = kit[name]
    s.playbackRate.value = rate
    const g = ac.createGain()
    g.gain.value = v
    s.connect(g)
    let end = g
    if (pan) { end = ac.createStereoPanner(); end.pan.value = pan; g.connect(end) }
    end.connect(to)
    if (wet) { const w = ac.createGain(); w.gain.value = wet; end.connect(w); w.connect(room) }
    s.start(at)
  }
  function play(name, midi, at, secs, v, { to = music, pan = 0, wet = 0.25 } = {}) {
    const root = rootOf(midi)
    const s = ac.createBufferSource()
    s.buffer = tone(name, root)
    s.playbackRate.value = 2 ** ((midi - root) / 12)
    const g = ac.createGain()
    const vol = v * LOUD[name]
    const hold = holds(name)
    const end = at + (hold ? Math.max(0.07, secs) : Math.max(0.16, secs * 1.35))
    // 短音收得快，連續快速音才不會糊在一起
    const fade = Math.min(hold ? 0.07 : 0.13, 0.02 + secs * 0.2)
    g.gain.setValueAtTime(vol, at)
    g.gain.setValueAtTime(vol, end)
    g.gain.setTargetAtTime(0, end, fade)
    s.connect(g)
    let tail = g
    if (pan) { tail = ac.createStereoPanner(); tail.pan.value = pan; g.connect(tail) }
    tail.connect(to)
    if (wet) { const w = ac.createGain(); w.gain.value = wet; tail.connect(w); w.connect(room) }
    s.start(at)
    s.stop(end + fade * 6)
  }

  function groove(name, s, at, kind, first) {
    const g = GROOVES[name]
    const call = kind === 'call'
    for (const part in g) {
      // 出題段落把小鼓讓給玩家的敲擊
      if (call && (part === 'snare' || part === 'clap' || part === 'tom')) continue
      const v = Number(g[part][s]) / 9
      if (!v) continue
      const loud = part === 'kick' || part === 'boom'
      strike(drums, part, at, v * (loud ? 1 : call ? 0.4 : 0.75), { pan: { hat: 0.25, open: 0.25, shaker: -0.3, jingle: -0.2, rim: 0.15 }[part] ?? 0, wet: part === 'snare' || part === 'clap' || part === 'boom' ? 0.12 : 0 })
      if (part === 'kick' && v > 0.8) { music.gain.setTargetAtTime(0.66, at, 0.006); music.gain.setTargetAtTime(0.8, at + 0.07, 0.06) }
    }
    if (kind === 'finale') {
      if (s % 4 === 0 && !Number(g.kick?.[s] ?? 0) && !g.boom) strike(drums, 'kick', at, 0.75)
      if (s % 4 === 2) strike(drums, 'open', at, 0.26, { pan: 0.3 })
    }
    if (first && s === 0) strike(drums, 'crash', at, 0.5, { wet: 0.2, pan: -0.15 })
  }

  function step(i, at) {
    const { song: tune, bars, steps, beats } = chart
    const bar = Math.floor(i / steps)
    const info = bars[bar]
    const s = i % steps
    const len = chart.step
    if (!info) {
      if (s || bar !== bars.length) return
      const { root, minor } = chordAt(chart, bars.length - 1, steps - 1)
      strike(drums, 'kick', at, 1)
      strike(drums, 'crash', at, 0.7, { wet: 0.3 })
      play('bass', root - 24, at, 1.2, 0.8, { wet: 0 })
      ;[0, 7, 12, 12 + (minor ? 3 : 4), 19].forEach((k, n) => play(tune.lead, root + k, at, 1.4, 0.32, { pan: (n - 2) * 0.2, wet: 0.5 }))
      return
    }
    const { kind } = info
    const full = kind === 'finale'
    const { root, minor } = chordAt(chart, bar, s)
    const third = minor ? 3 : 4
    const slots = steps / chart.harmony[bar].length
    const change = s % slots === 0

    // 主旋律：重拍稍強，最終樂章加上第二種樂器
    const melody = chart.tune.get(i)
    if (melody) {
      const accent = s % 4 === 0 ? 1 : 0.86
      const v = (melody.soft ? 0.3 : 0.62) * accent
      play(tune.lead, melody.midi, at, melody.len * len * 0.96, v, { wet: 0.3 })
      if (full && tune.top) play(tune.top, melody.midi, at, melody.len * len * 0.96, v * 0.55, { pan: 0.25, wet: 0.3 })
    }

    if (kind === 'intro') {
      if (s % 4 === 0) strike(drums, 'rim', at, s ? 0.55 : 0.85)
      if (bar === 1 && s >= steps - 4 && !tune.verse) strike(drums, 'snare', at, 0.2 + (s - steps + 4) * 0.12)
    } else {
      groove(tune.groove, s, at, kind, info.first)
      // 每四小節的過門
      if (bar % 4 === 1 && kind !== 'call' && s >= steps - 3) strike(drums, 'tom', at, 0.45 + (s - steps + 3) * 0.12, { rate: 1.5 - (s - steps + 3) * 0.22 })
      if (BASS[tune.bass].includes(s)) {
        const line = BASS[tune.bass]
        const gap = (line[line.indexOf(s) + 1] ?? steps) - s
        const fifth = (tune.bass === 'oom' && s === 8 && !change) || (tune.bass === 'walk' && s % 8 === 4 && !change) || (tune.bass === 'drive' && s % 8 === 6)
        play('bass', root - 24 + (fifth ? 7 : 0), at, Math.min(gap, 4) * len * 0.9, kind === 'call' ? 0.5 : 0.72, { wet: 0 })
      }
    }

    // 伴奏：pad 鋪底和弦、stab 弱拍和弦、arp 分解和弦
    const soft = kind === 'call' ? 0.75 : full ? 1.15 : 1
    for (const [type, name, up, v] of tune.comp) {
      const chord = [0, third, 7]
      if (type === 'pad') {
        if (change) chord.forEach((k, n) => play(name, root + up + k, at, slots * len * 0.97, v * soft, { pan: (n - 1) * 0.45, wet: 0.35 }))
      } else if (kind === 'intro' && bar === 0) continue
      else if (type === 'stab') {
        const hit = beats === 3 ? s === 4 || s === 8 : tune.bass === 'offbeat' ? s % 4 === 0 : s % 8 === 4
        if (hit) chord.forEach((k, n) => play(name, root + up + k, at, len * 2, v * soft, { pan: (n - 1) * 0.3, wet: 0.2 }))
      } else if (s % 2 === 0) {
        const k = [0, 7, 12, 12 + third, 12, 7][(s / 2) % 6]
        play(name, root + up + k, at, len * 3, v * soft * (s % 4 ? 0.8 : 1), { pan: s % 4 ? -0.4 : 0.35, wet: 0.35 })
      }
    }
  }

  const live = () => on && ac && song

  return {
    // 只在玩家開始對戰後才發聲；選單的示範沒有音樂
    start(sim) {
      open()
      song = sim
      next = 0
      offset = null
      on = true
    },
    stop() {
      on = false
      if (out) out.gain.setTargetAtTime(0, ac.currentTime, 0.015)
    },
    // 每個畫面呼叫一次；time 為內插後的樂曲時間
    sync(sim, time, muted) {
      if (!on || !ac || sim !== song || ac.state !== 'running') return
      if (chart !== sim.chart) { chart = sim.chart; offset = null; prepare() }
      // 每個畫面最多花幾毫秒準備樂器音
      const until = performance.now() + (sim.phase === 'fight' ? 2 : 7)
      while (todo.length && performance.now() < until) { const [name, root] = todo.shift().split('|'); tone(name, Number(root)) }
      // 選歌時試聽合奏段落
      if (sim.phase === 'pick') time = sim.pick.time - sim.pick.from + sim.chart.bar * 2
      else if (sim.hold > 0 || sim.phase !== 'fight') { offset = null; return }
      if (sim.pick.done > 0 && sim.phase === 'pick') { offset = null; out.gain.setTargetAtTime(0, ac.currentTime, 0.12); return }
      const lag = Math.min(0.3, ac.outputLatency || ac.baseLatency || 0)
      const want = ac.currentTime - lag - time
      if (offset === null || Math.abs(want - offset) > 0.035) {
        // 剛開始或時間跳動：重新對齊，並從目前位置之後的音符接著排
        const back = offset === null
        offset = want
        if (back) { next = Math.max(0, Math.ceil(time / sim.chart.step - 0.2)); out.gain.cancelScheduledValues(ac.currentTime) }
      } else offset += (want - offset) * 0.04
      out.gain.setTargetAtTime(muted ? 0 : 0.78, ac.currentTime, 0.01)
      while (next * sim.chart.step < time + AHEAD + lag) {
        const at = offset + next * sim.chart.step
        if (at > ac.currentTime - 0.04) step(next, Math.max(at, ac.currentTime))
        next += 1
      }
    },
    // 太鼓般的敲擊：內側兩軌是渾厚的「咚」，外側兩軌是清脆的「喀」
    tap(id, lane, power = 1) {
      if (!live()) return
      const at = ac.currentTime
      const pan = id ? 0.22 : -0.22
      if (lane === 0 || lane === 3) strike(hits, 'ka', at, power, { pan, wet: 0.1 })
      else strike(hits, 'don', at, power, { pan, wet: 0.1 })
    },
    // 命中後疊上去的層次：大音符加重低音，完美加一點亮光
    accent(id, big, grade) {
      if (!live()) return
      const at = ac.currentTime
      if (big) strike(hits, 'boom', at, 0.85, { wet: 0.2 })
      if (grade === 'perfect') strike(hits, 'shine', at, 0.1, { pan: id ? 0.3 : -0.3 })
    },
    // 出題與接招沒有現成旋律，由玩家敲出音高
    note(id, pitch, power = 1) {
      if (!live()) return
      play('koto', pitch + 12, ac.currentTime, 0.4, 0.5 * power, { to: hits, pan: id ? 0.35 : -0.35, wet: 0.3 })
    },
    // 力拼連打：越接近推倒對方音越高
    mash(id, tug) {
      if (!live()) return
      strike(hits, 'tom', ac.currentTime, 0.45, { rate: 1.3 * 2 ** ((id ? -tug : tug) * 0.9), pan: id ? 0.3 : -0.3 })
    },
    tick() { if (live()) strike(hits, 'rim', ac.currentTime, 0.7) },
    slip(id) {
      if (!live()) return
      strike(hits, 'snare', ac.currentTime, 0.2, { rate: 0.55, pan: id ? 0.3 : -0.3 })
    },
    dispose() {
      on = false
      ac?.close()
      ac = null
    }
  }
}
