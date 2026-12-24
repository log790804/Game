// 配樂合成：以模擬的樂曲時間為準往前排程，因此暫停、卡頓後聲音與音符仍然對齊。
import { chordAt, lanePitch } from './chart.js'

const AHEAD = 0.14
const hz = (m) => 440 * 2 ** ((m - 69) / 12)

export function createMusic() {
  let ac = null
  let master, drums, synth, echo, noise
  let song = null
  let next = 0 // 下一個要排程的十六分音符
  let offset = null // 音訊時鐘與樂曲時間的差
  let on = false
  let chart = null

  function open() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext
      if (!AC) return
      ac = new AC({ latencyHint: 'interactive' })
      const comp = ac.createDynamicsCompressor()
      comp.threshold.value = -12
      comp.ratio.value = 5
      comp.connect(ac.destination)
      const bus = (to, v) => { const g = ac.createGain(); g.gain.value = v; g.connect(to); return g }
      master = bus(comp, 0)
      drums = bus(master, 0.62)
      synth = bus(master, 0.34)
      // 主旋律的殘響用回授延遲
      echo = bus(master, 0.2)
      const delay = ac.createDelay(1)
      delay.delayTime.value = 0.28
      const back = bus(delay, 0.35)
      echo.disconnect()
      echo.connect(delay)
      delay.connect(back)
      delay.connect(master)
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate)
      const d = noise.getChannelData(0)
      for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1
    }
    ac.resume()
  }

  function env(at, t, v, out, attack = 0.003) {
    const g = ac.createGain()
    g.gain.setValueAtTime(0.0001, at)
    g.gain.linearRampToValueAtTime(v, at + attack)
    g.gain.exponentialRampToValueAtTime(0.0008, at + t)
    g.connect(out)
    return g
  }
  function osc(at, f, t, type, v, out, { cut = 0, to = 0, detune = 0, attack } = {}) {
    const o = ac.createOscillator()
    o.type = type
    o.detune.value = detune
    o.frequency.setValueAtTime(f, at)
    if (to) o.frequency.exponentialRampToValueAtTime(to, at + t * 0.7)
    let end = env(at, t, v, out, attack)
    if (cut) {
      const flt = ac.createBiquadFilter()
      flt.type = 'lowpass'
      flt.Q.value = 5
      flt.frequency.setValueAtTime(cut, at)
      flt.frequency.exponentialRampToValueAtTime(Math.max(120, cut * 0.25), at + t)
      flt.connect(end)
      end = flt
    }
    o.connect(end)
    o.start(at)
    o.stop(at + t + 0.02)
  }
  function hit(at, t, v, f, type = 'highpass', q = 0.7, to = f) {
    const s = ac.createBufferSource()
    s.buffer = noise
    const flt = ac.createBiquadFilter()
    flt.type = type
    flt.Q.value = q
    flt.frequency.setValueAtTime(f, at)
    if (to !== f) flt.frequency.exponentialRampToValueAtTime(to, at + t)
    s.connect(flt).connect(env(at, t, v, drums))
    s.start(at, Math.random() * 0.5)
    s.stop(at + t + 0.02)
  }
  const kick = (at) => {
    osc(at, 165, 0.24, 'sine', 1, drums, { to: 44 })
    hit(at, 0.02, 0.3, 3000)
    // 大鼓落下時把和弦壓低，節拍更清楚
    synth.gain.setTargetAtTime(0.16, at, 0.008)
    synth.gain.setTargetAtTime(0.34, at + 0.09, 0.07)
  }
  const snare = (at, v = 0.6) => { hit(at, 0.17, v, 1700, 'bandpass', 0.6); osc(at, 230, 0.1, 'triangle', v * 0.6, drums, { to: 150 }) }

  // 主旋律音色：弦樂、撥弦、銅管；音量比玩家打出的聲音小，漏接時仍聽得出是哪首歌
  function lead(at, midi, t, kind, v) {
    const f = hz(midi)
    if (kind === 'pluck') {
      osc(at, f, Math.max(0.3, t), 'triangle', v * 1.3, master)
      osc(at, f * 2, 0.14, 'square', v * 0.25, master, { cut: 4200 })
    } else for (const d of [-7, 7]) osc(at, f, t * 1.25 + 0.08, 'sawtooth', v * 0.62, master, { cut: kind === 'brass' ? 2400 : 3400, detune: d, attack: kind === 'brass' ? 0.015 : 0.03 })
    osc(at, f, t, 'sine', v * 0.3, echo)
  }

  function step(i, at) {
    const { song: tune, bars, steps, beats } = chart
    const bar = Math.floor(i / steps)
    const info = bars[bar]
    if (!info) {
      if (i === bars.length * steps) { kick(at); hit(at, 1.4, 0.5, 5000); [0, 1, 2, 3].forEach((l) => osc(at, hz(lanePitch(chart, tune.verse ? bars.length - 1 : 0, l, steps - 1 - ((steps - 1) % 4))), 1.6, 'sawtooth', 0.2, synth, { cut: 3000 })) }
      return
    }
    const s = i % steps
    const { kind } = info
    const full = kind === 'finale'
    const quiet = kind === 'intro' || kind === 'call'
    const chord = chordAt(chart, bar, s)
    const { minor } = chord
    const base = chord.root - 24
    const waltz = beats === 3
    const melody = chart.tune.get(i)
    if (melody) lead(at, melody.midi, melody.len * chart.step, tune.lead, full ? 0.13 : 0.11)
    const len = chart.step
    if (kind === 'intro') {
      if (s % 4 === 0) { hit(at, 0.05, 0.4, 6000); osc(at, s ? 880 : 1320, 0.06, 'square', 0.14, drums) }
      if (bar === 1 && s === 0) hit(at, chart.bar, 0.35, 400, 'bandpass', 1.2, 7000)
      if (bar === 1 && s >= steps - 4 && !tune.verse) snare(at, 0.2 + (s - steps + 4) * 0.12)
    } else {
      if (info.first && s === 0) hit(at, 1.2, 0.5, 5200)
      if (waltz ? s === 0 : s % 4 === 0 || (full && s === 14)) kick(at)
      if (waltz ? s === 4 || s === 8 : s % 8 === 4) snare(at, waltz ? 0.28 : kind === 'call' ? 0.4 : 0.6)
      if (s % 4 === 2) hit(at, 0.07, 0.24, 8500)
      else if (!quiet) hit(at, 0.025, full ? 0.15 : 0.09, 9500)
      // 每四小節的過門
      if (bar % 4 === 1 && !quiet && s >= steps - 3) snare(at, 0.3 + (s - steps + 3) * 0.1)
    }
    const line = { gallop: [0, 3, 4, 6, 8, 11, 12, 14], offbeat: [2, 6, 10, 14, 15], walk: [0, 4, 6, 8, 12, 14], waltz: [0, 6] }[tune.bass]
    if (kind !== 'intro' && line.includes(s)) {
      const m = base + (tune.bass === 'walk' ? [0, 0, 0, 0, minor ? 3 : 4, 0, 7, 0, 7][Math.floor(s / 2)] ?? 0 : s === 14 || s === 11 ? 12 : 0)
      osc(at, hz(m), len * 1.9, 'sawtooth', 0.62, synth, { cut: full ? 1500 : 800 })
      osc(at, hz(m - 12), len * 1.9, 'sine', 0.5, synth)
    }
    const third = minor ? 3 : 4
    if ((waltz ? s === 4 || s === 8 || (s === 0 && kind === 'call') : s % 8 === 0) && kind !== 'intro') for (const k of [12, 12 + third, 19]) for (const d of [-9, 9]) osc(at, hz(base + 12 + k), len * (waltz ? 3 : 8), 'sawtooth', kind === 'call' ? 0.05 : 0.085, synth, { cut: full ? 3600 : 1700, detune: d, attack: 0.04 })
    // 琶音鋪底，最終樂章加倍；有原曲旋律時讓開，不搶主角
    if (!melody && ((kind === 'bridge' && s % 2 === 0) || full || (kind === 'intro' && s % 2 === 0))) osc(at, hz(base + 36 + [0, third, 7, 12, 7, third][(i * (full ? 1 : 0.5)) % 6 | 0]), len * 1.4, 'square', full ? 0.1 : 0.12, synth, { cut: 2800 })
  }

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
      if (master) master.gain.setTargetAtTime(0, ac.currentTime, 0.015)
    },
    // 每個畫面呼叫一次；time 為內插後的樂曲時間
    sync(sim, time, muted) {
      if (!on || !ac || sim !== song || ac.state !== 'running') return
      // 選歌時試聽合奏段落
      if (sim.phase === 'pick') time = sim.pick.time - sim.pick.from + sim.chart.bar * 2
      else if (sim.hold > 0 || sim.phase !== 'fight') { offset = null; return }
      if (sim.pick.done > 0 && sim.phase === 'pick') { offset = null; master.gain.setTargetAtTime(0, ac.currentTime, 0.12); return }
      if (chart !== sim.chart) { chart = sim.chart; offset = null }
      const lag = Math.min(0.3, ac.outputLatency || ac.baseLatency || 0)
      const want = ac.currentTime - lag - time
      if (offset === null || Math.abs(want - offset) > 0.035) {
        // 剛開始或時間跳動：重新對齊，並從目前位置之後的音符接著排
        const back = offset === null
        offset = want
        if (back) { next = Math.max(0, Math.ceil(time / sim.chart.step - 0.2)); master.gain.cancelScheduledValues(ac.currentTime) }
      } else offset += (want - offset) * 0.04
      master.gain.setTargetAtTime(muted ? 0 : 0.7, ac.currentTime, 0.01)
      while (next * sim.chart.step < time + AHEAD + lag) {
        const at = offset + next * sim.chart.step
        if (at > ac.currentTime - 0.04) step(next, Math.max(at, ac.currentTime))
        next += 1
      }
    },
    // 打擊聲就是主旋律：兩位玩家音色與左右聲道不同，越準越亮
    note(id, pitch, grade, len = 0) {
      if (!on || !ac) return
      const at = ac.currentTime
      const pan = ac.createStereoPanner()
      pan.pan.value = id ? 0.4 : -0.4
      pan.connect(master)
      pan.connect(echo)
      const v = grade === 'perfect' ? 0.3 : grade === 'great' ? 0.24 : 0.17
      const t = Math.max(0.26, len)
      const f = hz(pitch + 12)
      if (id === 0) {
        osc(at, f, t, 'sawtooth', v, pan, { cut: grade === 'perfect' ? 5200 : 2200, detune: -6 })
        osc(at, f, t, 'sawtooth', v * 0.7, pan, { cut: 3000, detune: 8 })
      } else {
        osc(at, f, t, 'square', v * 0.7, pan, { cut: grade === 'perfect' ? 6000 : 2600 })
        osc(at, f * 2, t * 0.7, 'triangle', v * 0.8, pan)
      }
      hit(at, 0.03, 0.3, 4200)
    },
    // 太鼓般的敲擊：內側兩軌是渾厚的「咚」，外側兩軌是清脆的「喀」；大音符更重，空打較輕
    drum(lane, power = 1) {
      if (!on || !ac) return
      const at = ac.currentTime
      const v = Math.min(1.5, power)
      if (lane === 0 || lane === 3) {
        hit(at, 0.05, 0.75 * v, 2300, 'bandpass', 1.6)
        osc(at, 1050, 0.06, 'triangle', 0.4 * v, drums, { to: 620 })
        if (power > 1) hit(at, 0.12, 0.5, 3400, 'bandpass', 0.8)
      } else {
        osc(at, 190, 0.2 + 0.1 * v, 'sine', 0.95 * v, drums, { to: 72 })
        osc(at, 330, 0.07, 'triangle', 0.35 * v, drums, { to: 160 })
        hit(at, 0.03, 0.4 * v, 900, 'lowpass')
      }
    },
    // 力拼連打：越接近推倒對方音越高
    mash(id, tug) {
      if (!on || !ac) return
      const at = ac.currentTime
      osc(at, 330 * 2 ** ((id ? -tug : tug) * 0.9 + (id ? 0.25 : 0)), 0.09, 'square', 0.1, master, { cut: 2600 })
      hit(at, 0.03, 0.35, 2600)
    },
    tick() { if (on && ac) osc(ac.currentTime, 990, 0.08, 'square', 0.12, master) },
    slip(id) {
      if (!on || !ac) return
      osc(ac.currentTime, id ? 150 : 130, 0.12, 'square', 0.1, master, { to: 70, cut: 700 })
    },
    dispose() {
      on = false
      ac?.close()
      ac = null
    }
  }
}
